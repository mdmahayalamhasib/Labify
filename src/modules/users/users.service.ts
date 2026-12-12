// Author: Sazid Ahmed Ekram
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import * as bcrypt from "bcryptjs";
import { Repository } from "typeorm";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { User } from "./entities/user.entity";
import { AccountRole } from "@/common/enums/account-role.enum";
import { VerificationStatus } from "@/common/enums/verification-status.enum";

const PASSWORD_SALT_ROUNDS = 10;

// One safe response shape is used everywhere so password hashes never escape.
export function toSafeUser(user: User) {
  return {
    userId: user.userId,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    emailConfirmed: Boolean(user.emailConfirmedAt),
    orcid: user.orcid ?? null,
    orcidVerified: Boolean(user.orcidVerifiedAt),
    skills: user.skills ?? [],
    photoPath: user.photoPath ?? null,
    verificationStatus: user.verificationStatus,
    status: user.status,
    notifyByEmail: user.notifyByEmail,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async create(dto: CreateUserDto, options: { emailConfirmed?: boolean } = {}) {
    const user = this.usersRepository.create({
      fullName: dto.fullName,
      email: dto.email.toLowerCase(),
      passwordHash: await bcrypt.hash(dto.password, PASSWORD_SALT_ROUNDS),
      role: dto.role ?? AccountRole.RESEARCHER,
      emailConfirmedAt: options.emailConfirmed ? new Date() : null,
    });

    try {
      const savedUser = await this.usersRepository.save(user);
      return toSafeUser(savedUser);
    } catch (error) {
      if (this.isDuplicateEmail(error)) {
        throw new ConflictException(
          "An account with this email already exists",
        );
      }
      throw error;
    }
  }

  // AuthService needs the password hash only for the credential comparison.
  findByEmail(email: string) {
    return this.usersRepository
      .createQueryBuilder("user")
      .addSelect("user.passwordHash")
      .where("LOWER(user.email) = LOWER(:email)", { email })
      .getOne();
  }

  async findEntity(userId: string) {
    const user = await this.usersRepository.findOne({ where: { userId } });
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  async findById(userId: string) {
    return toSafeUser(await this.findEntity(userId));
  }

  async findAll(page: number, limit: number) {
    const [users, total] = await this.usersRepository.findAndCount({
      order: { createdAt: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data: users.map(toSafeUser),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async update(userId: string, dto: UpdateUserDto) {
    const user = await this.findEntity(userId);

    if (dto.fullName !== undefined) user.fullName = dto.fullName;
    if (dto.email !== undefined) user.email = dto.email.toLowerCase();
    if (dto.role !== undefined) user.role = dto.role;
    if (dto.password !== undefined) {
      user.passwordHash = await bcrypt.hash(dto.password, PASSWORD_SALT_ROUNDS);
    }

    try {
      return toSafeUser(await this.usersRepository.save(user));
    } catch (error) {
      if (this.isDuplicateEmail(error)) {
        throw new ConflictException(
          "An account with this email already exists",
        );
      }
      throw error;
    }
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.findEntity(userId);

    if (dto.fullName !== undefined) user.fullName = dto.fullName;
    if (dto.skills !== undefined) {
      user.skills = [...new Set(dto.skills.map((skill) => skill.trim()).filter(Boolean))];
    }
    if (dto.notifyByEmail !== undefined) user.notifyByEmail = dto.notifyByEmail;
    if (dto.orcid !== undefined && dto.orcid !== user.orcid) {
      user.orcid = dto.orcid || null;
      user.orcidVerifiedAt = null;
    }

    return toSafeUser(await this.usersRepository.save(user));
  }

  async setPhoto(userId: string, photoPath: string) {
    const user = await this.findEntity(userId);
    user.photoPath = photoPath;
    return toSafeUser(await this.usersRepository.save(user));
  }

  async markOrcidVerified(userId: string) {
    const user = await this.findEntity(userId);
    user.orcidVerifiedAt = new Date();
    if (user.verificationStatus !== VerificationStatus.VERIFIED) {
      user.verificationStatus = VerificationStatus.VERIFIED;
    }
    return toSafeUser(await this.usersRepository.save(user));
  }

  async requestManualVerification(userId: string) {
    const user = await this.findEntity(userId);
    if (user.verificationStatus !== VerificationStatus.VERIFIED) {
      user.verificationStatus = VerificationStatus.PENDING;
    }
    return toSafeUser(await this.usersRepository.save(user));
  }

  async confirmEmail(userId: string) {
    await this.usersRepository.update({ userId }, { emailConfirmedAt: new Date() });
  }

  async setPassword(userId: string, password: string) {
    await this.usersRepository.update(
      { userId },
      { passwordHash: await bcrypt.hash(password, PASSWORD_SALT_ROUNDS) },
    );
  }

  async remove(userId: string) {
    const user = await this.findEntity(userId);
    await this.usersRepository.remove(user);
    return { message: "User deleted successfully" };
  }

  private isDuplicateEmail(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    );
  }
}
