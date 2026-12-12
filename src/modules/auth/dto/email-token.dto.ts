import {
  IsEmail,
  IsHexadecimal,
  IsString,
  IsStrongPassword,
  Length,
} from "class-validator";

export class ConfirmEmailDto {
  @IsHexadecimal()
  @Length(64, 64)
  token!: string;
}

export class EmailOnlyDto {
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @IsHexadecimal()
  @Length(64, 64)
  token!: string;

  @IsString()
  @IsStrongPassword({ minLength: 8 })
  password!: string;
}
