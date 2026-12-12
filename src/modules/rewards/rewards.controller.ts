import { Controller, Get, Param, ParseUUIDPipe } from "@nestjs/common";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { Public } from "@/common/decorators/public.decorator";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { RewardsService } from "./rewards.service";

@Controller("badges")
export class RewardsController {
  constructor(private readonly rewardsService: RewardsService) {}

  @Public()
  @Get()
  list() {
    return this.rewardsService.listBadges();
  }

  @Get("me")
  mine(@CurrentUser() user: AuthUser) {
    return this.rewardsService.userBadges(user.id);
  }

  @Public()
  @Get("users/:userId")
  forUser(@Param("userId", ParseUUIDPipe) userId: string) {
    return this.rewardsService.userBadges(userId);
  }
}
