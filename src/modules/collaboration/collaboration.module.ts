import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LabMember } from "../labs/entities/lab-member.entity";
import { BoardPostsController, ProposalsController } from "./board-posts.controller";
import { BoardPostsService } from "./board-posts.service";
import { CollaborationsController } from "./collaborations.controller";
import { CollaborationsService } from "./collaborations.service";
import { AgreementItem } from "./entities/agreement-item.entity";
import { BoardPost } from "./entities/board-post.entity";
import { CollabParticipant } from "./entities/collab-participant.entity";
import { CollabReview } from "./entities/collab-review.entity";
import { Collaboration } from "./entities/collaboration.entity";
import { Proposal } from "./entities/proposal.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BoardPost,
      Proposal,
      Collaboration,
      CollabParticipant,
      AgreementItem,
      CollabReview,
      LabMember,
    ]),
  ],
  controllers: [BoardPostsController, ProposalsController, CollaborationsController],
  providers: [BoardPostsService, CollaborationsService],
  exports: [BoardPostsService],
})
export class CollaborationModule {}
