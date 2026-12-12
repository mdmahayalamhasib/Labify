import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { HttpService } from "@nestjs/axios";
import { ConfigService } from "@nestjs/config";
import { AxiosError } from "axios";
import { firstValueFrom } from "rxjs";
import { UsersService } from "./users.service";

@Injectable()
export class OrcidService {
  private readonly logger = new Logger(OrcidService.name);

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
    private readonly usersService: UsersService,
  ) {}

  // When ORCID cannot be reached, the account is queued for administrator review instead.
  async verify(userId: string) {
    const user = await this.usersService.findEntity(userId);
    if (!user.orcid) {
      throw new BadRequestException("Add your ORCID iD to your profile first");
    }

    const baseUrl = this.config.get<string>("ORCID_API_URL") ?? "https://pub.orcid.org/v3.0";

    try {
      await firstValueFrom(
        this.http.get(`${baseUrl}/${encodeURIComponent(user.orcid)}/person`, {
          headers: { Accept: "application/json" },
        }),
      );
    } catch (error) {
      if (error instanceof AxiosError && error.response?.status === 404) {
        throw new NotFoundException("This ORCID iD does not exist");
      }
      this.logger.warn(
        `ORCID lookup failed for ${user.orcid}: ${error instanceof Error ? error.message : error}`,
      );
      return {
        verified: false,
        message: "ORCID could not be reached; your account was sent to an administrator for review",
        user: await this.usersService.requestManualVerification(userId),
      };
    }

    return { verified: true, user: await this.usersService.markOrcidVerified(userId) };
  }
}
