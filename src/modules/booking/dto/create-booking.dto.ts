
import {
  IsString,
  IsNotEmpty,
  IsUUID,
  IsOptional,
  IsDateString,
  IsBoolean,
} from "class-validator";

export class CreateBookingDto {
  @IsNotEmpty()
  @IsUUID()
  equipmentId: string = "";

  @IsNotEmpty()
  @IsDateString()
  startTime: string = "";

  @IsNotEmpty()
  @IsDateString()
  endTime: string = "";

  @IsOptional()
  @IsString()
  purpose?: string;

  // Must be true when an active rule on the equipment lists required training.
  @IsOptional()
  @IsBoolean()
  trainingConfirmed?: boolean;
}
