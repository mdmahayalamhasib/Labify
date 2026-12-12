import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { Roles } from "@/common/decorators/roles.decorator";
import { AccountRole } from "@/common/enums/account-role.enum";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { AdminService } from "./admin.service";
import {
  CreateReportDto,
  ResolveReportDto,
  UpdateAccountStatusDto,
  VerificationDecisionDto,
} from "./dto/admin.dto";
import { ReportStatus } from "./entities/report.entity";

@Controller("admin")
@Roles(AccountRole.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get("stats")
  stats() {
    return this.adminService.stats();
  }

  @Get("reports")
  listReports(
    @Query("status", new ParseEnumPipe(ReportStatus, { optional: true })) status?: ReportStatus,
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number = 1,
    @Query("limit", new DefaultValuePipe(20), ParseIntPipe) limit: number = 20,
  ) {
    return this.adminService.listReports(status, page, limit);
  }

  @Patch("reports/:id")
  resolveReport(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ResolveReportDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.adminService.resolveReport(id, dto, admin);
  }

  @Get("verifications")
  verificationQueue() {
    return this.adminService.verificationQueue();
  }

  @Patch("verifications/users/:id")
  decideUser(@Param("id", ParseUUIDPipe) id: string, @Body() dto: VerificationDecisionDto) {
    return this.adminService.decideUser(id, dto);
  }

  @Patch("verifications/labs/:id")
  decideLab(@Param("id", ParseUUIDPipe) id: string, @Body() dto: VerificationDecisionDto) {
    return this.adminService.decideLab(id, dto);
  }

  @Patch("users/:id/status")
  setAccountStatus(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.adminService.setAccountStatus(id, dto.status, admin);
  }
}

// Endpoints any signed-in user can call that feed the admin queues.
@Controller()
export class ModerationController {
  constructor(private readonly adminService: AdminService) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("reports")
  createReport(@Body() dto: CreateReportDto, @CurrentUser() user: AuthUser) {
    return this.adminService.createReport(dto, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post("users/me/verification-request")
  requestUserVerification(@CurrentUser() user: AuthUser) {
    return this.adminService.requestUserVerification(user);
  }

  @HttpCode(HttpStatus.OK)
  @Post("labs/:id/verification-request")
  requestLabVerification(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.adminService.requestLabVerification(id, user);
  }
}
