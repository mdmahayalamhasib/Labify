import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from "class-validator";

export const ORCID_PATTERN = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName?: string;

  // An empty string clears the ORCID iD.
  @IsOptional()
  @ValidateIf((dto: UpdateProfileDto) => dto.orcid !== "")
  @Matches(ORCID_PATTERN, { message: "orcid must look like 0000-0002-1825-0097" })
  orcid?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  skills?: string[];

  @IsOptional()
  @IsBoolean()
  notifyByEmail?: boolean;
}
