import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import {
  CreateActionItemDto,
  CreateMeetingDto,
  MeetingResponseDto,
  UpdateActionItemDto,
  UpdateMeetingDto,
} from "./dto/meeting.dto";
import { MeetingsService } from "./meetings.service";

@Controller("meetings")
export class MeetingsController {
  constructor(private readonly meetingsService: MeetingsService) {}

  @Post()
  create(@Body() dto: CreateMeetingDto, @CurrentUser() user: AuthUser) {
    return this.meetingsService.create(dto, user);
  }

  @Get()
  mine(
    @CurrentUser() user: AuthUser,
    @Query("upcoming", new DefaultValuePipe(false), ParseBoolPipe) upcoming: boolean,
  ) {
    return this.meetingsService.mine(user, upcoming);
  }

  @Get(":id/minutes.pdf")
  async minutesPdf(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const { filename, content } = await this.meetingsService.minutesPdf(id, user);
    res
      .set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      })
      .send(content);
  }

  @Get(":id/calendar.ics")
  async calendar(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const { filename, content } = await this.meetingsService.calendarIcs(id, user);
    res
      .set({
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      })
      .send(content);
  }

  @Get(":id")
  findOne(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.meetingsService.findOne(id, user);
  }

  @Patch(":id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateMeetingDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.meetingsService.update(id, dto, user);
  }

  @Delete(":id")
  remove(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.meetingsService.remove(id, user);
  }

  @Patch(":id/response")
  respond(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: MeetingResponseDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.meetingsService.respond(id, dto, user);
  }

  @Post(":id/action-items")
  addActionItem(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateActionItemDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.meetingsService.addActionItem(id, dto, user);
  }

  @Patch(":id/action-items/:itemId")
  updateActionItem(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateActionItemDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.meetingsService.updateActionItem(id, itemId, dto, user);
  }

  @Delete(":id/action-items/:itemId")
  removeActionItem(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.meetingsService.removeActionItem(id, itemId, user);
  }
}
