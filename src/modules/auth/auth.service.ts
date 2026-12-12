// Author: Sazid Ahmed Ekram
import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import * as bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { IsNull, MoreThan, Repository } from "typeorm";
import { AccountRole } from "@/common/enums/account-role.enum";
import { AccountStatus } from "@/common/enums/account-status.enum";
import { MailService } from "@/common/mail/mail.service";
import { toSafeUser, UsersService } from "@/modules/users/users.service";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { EmailToken, EmailTokenPurpose } from "./entities/email-token.entity";

const TOKEN_LIFETIME_MS: Record<EmailTokenPurpose, number> = {
  [EmailTokenPurpose.CONFIRM_EMAIL]: 24 * 60 * 60 * 1000,
  [EmailTokenPurpose.RESET_PASSWORD]: 60 * 60 * 1000,
};

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    private readonly config: ConfigService,
    @InjectRepository(EmailToken)
    private readonly tokenRepository: Repository<EmailToken>,
  ) {}

  async register(dto: RegisterDto) {
    // Public registration must never allow someone to create an administrator.
    if (dto.role === AccountRole.ADMIN) {
      throw new BadRequestException(
        "Administrator accounts must be created by an admin",
      );
    }
    const user = await this.usersService.create({
      ...dto,
      role: dto.role ?? AccountRole.RESEARCHER,
    });

    const token = await this.sendConfirmation(user.userId, user.email, user.fullName);
    return {
      user,
      message: "Check your email to confirm your account before signing in",
      ...this.devToken(token),
    };
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    const passwordMatches = user
      ? await bcrypt.compare(dto.password, user.passwordHash)
      : false;

    // Use the same response for an unknown email and an incorrect password.
    if (!user || !passwordMatches) {
      throw new UnauthorizedException("Email or password is incorrect");
    }
    if (!user.emailConfirmedAt) {
      throw new ForbiddenException("Confirm your email before signing in");
    }
    if (user.status === AccountStatus.SUSPENDED) {
      throw new ForbiddenException("This account has been suspended");
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.userId,
      email: user.email,
      role: user.role,
    });

    return { accessToken, user: toSafeUser(user) };
  }

  async confirmEmail(token: string) {
    const record = await this.consumeToken(token, EmailTokenPurpose.CONFIRM_EMAIL);
    await this.usersService.confirmEmail(record.userId);
    return { message: "Email confirmed. You can now sign in." };
  }

  // The same response is returned for unknown emails so accounts cannot be discovered.
  async resendConfirmation(email: string) {
    const user = await this.usersService.findByEmail(email);
    let token: string | undefined;
    if (user && !user.emailConfirmedAt) {
      token = await this.sendConfirmation(user.userId, user.email, user.fullName);
    }
    return {
      message: "If that account is waiting for confirmation, a new link has been sent",
      ...this.devToken(token),
    };
  }

  async forgotPassword(email: string) {
    const user = await this.usersService.findByEmail(email);
    let token: string | undefined;
    if (user) {
      token = await this.issueToken(user.userId, EmailTokenPurpose.RESET_PASSWORD);
      await this.mailService.send({
        to: user.email,
        subject: "Reset your Labify password",
        text:
          `Hello ${user.fullName},\n\n` +
          `Use this link within one hour to choose a new password:\n` +
          `${this.mailService.frontendLink(`/reset-password?token=${token}`)}\n\n` +
          `If you did not ask for this, you can ignore this email.`,
      });
    }
    return {
      message: "If that email has an account, a reset link has been sent",
      ...this.devToken(token),
    };
  }

  async resetPassword(token: string, password: string) {
    const record = await this.consumeToken(token, EmailTokenPurpose.RESET_PASSWORD);
    await this.usersService.setPassword(record.userId, password);
    // A completed reset proves ownership of the inbox.
    await this.usersService.confirmEmail(record.userId);
    return { message: "Password updated. You can now sign in." };
  }

  private async sendConfirmation(userId: string, email: string, fullName: string) {
    const token = await this.issueToken(userId, EmailTokenPurpose.CONFIRM_EMAIL);
    await this.mailService.send({
      to: email,
      subject: "Confirm your Labify account",
      text:
        `Hello ${fullName},\n\n` +
        `Confirm your email within 24 hours:\n` +
        `${this.mailService.frontendLink(`/confirm-email?token=${token}`)}\n`,
    });
    return token;
  }

  private async issueToken(userId: string, purpose: EmailTokenPurpose) {
    // Older unused links for the same purpose stop working once a new one is sent.
    await this.tokenRepository.update(
      { userId, purpose, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    const token = randomBytes(32).toString("hex");
    await this.tokenRepository.save(
      this.tokenRepository.create({
        userId,
        purpose,
        tokenHash: this.hash(token),
        expiresAt: new Date(Date.now() + TOKEN_LIFETIME_MS[purpose]),
      }),
    );
    return token;
  }

  private async consumeToken(token: string, purpose: EmailTokenPurpose) {
    const record = await this.tokenRepository.findOne({
      where: {
        tokenHash: this.hash(token),
        purpose,
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });
    if (!record) {
      throw new BadRequestException("This link is invalid, expired, or already used");
    }

    record.usedAt = new Date();
    await this.tokenRepository.save(record);
    return record;
  }

  private hash(token: string) {
    return createHash("sha256").update(token).digest("hex");
  }

  private devToken(token: string | undefined) {
    return token && this.config.get<string>("EXPOSE_DEV_TOKENS") === "true"
      ? { devToken: token }
      : {};
  }
}
