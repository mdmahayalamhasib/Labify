import { IsBoolean } from "class-validator";

export class NotificationPreferencesDto {
  @IsBoolean()
  notifyByEmail!: boolean;
}
