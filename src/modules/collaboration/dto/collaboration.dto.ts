import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { CollaborationStatus } from "../enums/collaboration.enums";

export class UpdateAgreementItemDto {
  // Changing the text clears everyone's agreement on this item.
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  content?: string;

  @IsOptional()
  @IsBoolean()
  agree?: boolean;
}

export class UpdateCollaborationStatusDto {
  @IsIn([CollaborationStatus.COMPLETED, CollaborationStatus.CANCELLED])
  status!: CollaborationStatus.COMPLETED | CollaborationStatus.CANCELLED;
}

export class CreateCollabReviewDto {
  @IsUUID()
  revieweeId!: string;

  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}
