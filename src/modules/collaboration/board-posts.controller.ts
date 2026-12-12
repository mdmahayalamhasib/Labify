import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { Public } from "@/common/decorators/public.decorator";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { BoardPostsService } from "./board-posts.service";
import { CreateBoardPostDto, UpdateBoardPostDto } from "./dto/board-post.dto";
import { CreateProposalDto, DecideProposalDto } from "./dto/proposal.dto";
import { BoardPostKind, BoardPostStatus } from "./enums/collaboration.enums";

@Controller("board-posts")
export class BoardPostsController {
  constructor(private readonly boardPostsService: BoardPostsService) {}

  @Public()
  @Get()
  list(
    @Query("q") q?: string,
    @Query("kind", new ParseEnumPipe(BoardPostKind, { optional: true })) kind?: BoardPostKind,
    @Query("skill") skill?: string,
    @Query("status", new ParseEnumPipe(BoardPostStatus, { optional: true }))
    status?: BoardPostStatus,
    @Query("authorId", new ParseUUIDPipe({ optional: true })) authorId?: string,
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number = 1,
    @Query("limit", new DefaultValuePipe(10), ParseIntPipe) limit: number = 10,
  ) {
    return this.boardPostsService.list({ q, kind, skill, status, authorId, page, limit });
  }

  @Public()
  @Get(":id")
  findOne(@Param("id", ParseUUIDPipe) id: string) {
    return this.boardPostsService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateBoardPostDto, @CurrentUser() user: AuthUser) {
    return this.boardPostsService.create(dto, user);
  }

  @Patch(":id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateBoardPostDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.boardPostsService.update(id, dto, user);
  }

  @Delete(":id")
  remove(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.boardPostsService.remove(id, user);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(":id/proposals")
  createProposal(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateProposalDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.boardPostsService.createProposal(id, dto, user);
  }

  @Get(":id/proposals")
  listProposals(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.boardPostsService.listPostProposals(id, user);
  }
}

@Controller("proposals")
export class ProposalsController {
  constructor(private readonly boardPostsService: BoardPostsService) {}

  @Get("mine")
  mine(@CurrentUser() user: AuthUser) {
    return this.boardPostsService.mine(user);
  }

  @Get("inbox")
  inbox(@CurrentUser() user: AuthUser) {
    return this.boardPostsService.inbox(user);
  }

  @Patch(":id/withdraw")
  withdraw(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.boardPostsService.withdraw(id, user);
  }

  @Patch(":id")
  decide(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: DecideProposalDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.boardPostsService.decide(id, dto, user);
  }
}
