import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  BookingStatusChangedEvent,
  CollaborationCompletedEvent,
  LabifyEvents,
  ProposalDecidedEvent,
  ReviewCreatedEvent,
} from "@/common/events/labify-events";
import { BookingStatus } from "@/common/enums/booking-status.enum";
import { CreditLedger } from "../credit-ledger/entities/credit-ledger.entity";
import { LabMember } from "../labs/entities/lab-member.entity";
import { LabMemberRole } from "../labs/enums/lab.enums";
import { RewardType } from "./reward-rules";
import { RewardsService } from "./rewards.service";

@Injectable()
export class RewardsListener {
  private readonly logger = new Logger(RewardsListener.name);

  constructor(
    private readonly rewards: RewardsService,
    @InjectRepository(LabMember)
    private readonly memberRepository: Repository<LabMember>,
    @InjectRepository(CreditLedger)
    private readonly ledgerRepository: Repository<CreditLedger>,
  ) {}

  // Lab owners earn what the booker paid once a booking on their equipment completes.
  @OnEvent(LabifyEvents.BOOKING_STATUS_CHANGED, { async: true })
  async onBookingStatusChanged(event: BookingStatusChangedEvent) {
    if (event.status !== BookingStatus.COMPLETED) return;
    await this.safely(RewardType.EQUIPMENT_SHARE, async () => {
      const owners = (
        await this.memberRepository.find({
          where: { labId: event.labId, memberRole: LabMemberRole.OWNER },
        })
      )
        .map((m) => m.userId)
        .filter((id) => id !== event.userId);
      if (owners.length === 0) return;

      const charge = await this.ledgerRepository.findOne({
        where: { userId: event.userId, refType: "booking", refId: event.bookingId },
      });
      const paid = charge ? Math.abs(Number(charge.amount)) : 0;
      if (paid === 0) return;

      const share = Math.floor((paid / owners.length) * 100) / 100;
      for (const ownerId of owners) {
        await this.rewards.award(ownerId, RewardType.EQUIPMENT_SHARE, event.bookingId, share);
      }
    });
  }

  @OnEvent(LabifyEvents.PROPOSAL_DECIDED, { async: true })
  async onProposalDecided(event: ProposalDecidedEvent) {
    await this.safely(RewardType.PROPOSAL_REVIEW, () =>
      this.rewards.award(event.postAuthorId, RewardType.PROPOSAL_REVIEW, event.proposalId),
    );
  }

  @OnEvent(LabifyEvents.REVIEW_CREATED, { async: true })
  async onReviewCreated(event: ReviewCreatedEvent) {
    await this.safely(RewardType.COLLAB_REVIEW, () =>
      this.rewards.award(event.reviewerId, RewardType.COLLAB_REVIEW, event.reviewId),
    );
  }

  @OnEvent(LabifyEvents.COLLABORATION_COMPLETED, { async: true })
  async onCollaborationCompleted(event: CollaborationCompletedEvent) {
    await this.safely(RewardType.COLLAB_COMPLETE, async () => {
      for (const userId of event.participantUserIds) {
        await this.rewards.award(userId, RewardType.COLLAB_COMPLETE, event.collaborationId);
      }
    });
  }

  private async safely(type: RewardType, work: () => Promise<unknown>) {
    try {
      await work();
    } catch (error) {
      this.logger.warn(
        `Could not award ${type}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }
}
