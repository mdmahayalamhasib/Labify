import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { CollaborationsService } from "./collaborations.service";
import {
  CreateCollabReviewDto,
  UpdateAgreementItemDto,
  UpdateCollaborationStatusDto,
} from "./dto/collaboration.dto";
import { CollaborationStatus } from "./enums/collaboration.enums";

@Controller("collaborations")
export class CollaborationsController {
  constructor(private readonly collaborationsService: CollaborationsService) {}

  @Get()
  mine(
    @CurrentUser() user: AuthUser,
    @Query("status", new ParseEnumPipe(CollaborationStatus, { optional: true }))
    status?: CollaborationStatus,
  ) {
    return this.collaborationsService.mine(user, status);
  }

  @Get(":id")
  findOne(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.collaborationsService.findOne(id, user);
  }

  @Patch(":id/items/:itemId")
  updateItem(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateAgreementItemDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.collaborationsService.updateItem(id, itemId, dto, user);
  }

  @Patch(":id/status")
  updateStatus(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateCollaborationStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.collaborationsService.updateStatus(id, dto, user);
  }

  @Post(":id/reviews")
  createReview(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateCollabReviewDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.collaborationsService.createReview(id, dto, user);
  }

  @Get(":id/reviews")
  listReviews(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.collaborationsService.listReviews(id, user);
  }
}
