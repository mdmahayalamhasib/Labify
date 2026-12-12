import { IsNotEmpty, IsString, IsUrl, MaxLength } from "class-validator";

export class CreateLinkedResourceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @IsUrl({ protocols: ["http", "https"], require_protocol: true })
  @MaxLength(2000)
  url!: string;
}

export class UploadLinkedResourceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;
}
