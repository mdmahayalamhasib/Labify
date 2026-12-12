import { IsEnum, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";
import { AccountStatus } from "@/common/enums/account-status.enum";
import { VerificationStatus } from "@/common/enums/verification-status.enum";
import { ReportTargetType } from "../entities/report.entity";

export class CreateReportDto {
  @IsEnum(ReportTargetType)
  targetType!: ReportTargetType;

  @IsUUID()
  targetId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

export enum ReportAction {
  DISMISS = "DISMISS",
  REMOVE_CONTENT = "REMOVE_CONTENT",
  SUSPEND_USER = "SUSPEND_USER",
}

export class ResolveReportDto {
  @IsEnum(ReportAction)
  action!: ReportAction;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class VerificationDecisionDto {
  @IsIn([
    VerificationStatus.VERIFIED,
    VerificationStatus.REJECTED,
    VerificationStatus.CLARIFICATION_REQUESTED,
  ])
  status!: VerificationStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class UpdateAccountStatusDto {
  @IsEnum(AccountStatus)
  status!: AccountStatus;
}
