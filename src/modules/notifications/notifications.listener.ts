import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  AccountStatusChangedEvent,
  BadgeAwardedEvent,
  BookingCreatedEvent,
  BookingStatusChangedEvent,
  CollaborationCompletedEvent,
  LabifyEvents,
  MeetingScheduledEvent,
  ProposalCreatedEvent,
  ProposalDecidedEvent,
  VerificationDecidedEvent,
} from "@/common/events/labify-events";
import { LabMember } from "../labs/entities/lab-member.entity";
import { LabMemberRole } from "../labs/enums/lab.enums";
import { NotificationsService, NotifyInput } from "./notifications.service";

@Injectable()
export class NotificationsListener {
  private readonly logger = new Logger(NotificationsListener.name);

  constructor(
    private readonly notifications: NotificationsService,
    @InjectRepository(LabMember)
    private readonly memberRepository: Repository<LabMember>,
  ) {}

  @OnEvent(LabifyEvents.BOOKING_CREATED, { async: true })
  async onBookingCreated(event: BookingCreatedEvent) {
    const owners = (await this.labOwnerIds(event.labId)).filter((id) => id !== event.userId);
    const needsReview = event.status === "PENDING";
    await this.send(owners, {
      type: LabifyEvents.BOOKING_CREATED,
      title: needsReview ? "Booking awaiting approval" : "New booking",
      body: `${event.equipmentName} was booked for ${event.startTime.toISOString()}.`,
      link: `/bookings/${event.bookingId}`,
    });
  }

  @OnEvent(LabifyEvents.BOOKING_STATUS_CHANGED, { async: true })
  async onBookingStatusChanged(event: BookingStatusChangedEvent) {
    const recipients =
      event.changedById === event.userId
        ? (await this.labOwnerIds(event.labId)).filter((id) => id !== event.userId)
        : [event.userId];
    await this.send(recipients, {
      type: LabifyEvents.BOOKING_STATUS_CHANGED,
      title: `Booking ${event.status.toLowerCase()}`,
      body: `The booking for ${event.equipmentName} on ${event.startTime.toISOString()} is now ${event.status}.`,
      link: `/bookings/${event.bookingId}`,
    });
  }

  @OnEvent(LabifyEvents.PROPOSAL_CREATED, { async: true })
  async onProposalCreated(event: ProposalCreatedEvent) {
    await this.send([event.postAuthorId], {
      type: LabifyEvents.PROPOSAL_CREATED,
      title: "New collaboration proposal",
      body: `Someone sent a proposal for "${event.postTitle}".`,
      link: `/proposals/inbox`,
    });
  }

  @OnEvent(LabifyEvents.PROPOSAL_DECIDED, { async: true })
  async onProposalDecided(event: ProposalDecidedEvent) {
    await this.send([event.senderId], {
      type: LabifyEvents.PROPOSAL_DECIDED,
      title: `Proposal ${event.status.toLowerCase()}`,
      body: `Your proposal for "${event.postTitle}" was ${event.status.toLowerCase()}.`,
      link: event.collaborationId ? `/collaborations/${event.collaborationId}` : `/proposals/mine`,
    });
  }

  @OnEvent(LabifyEvents.COLLABORATION_COMPLETED, { async: true })
  async onCollaborationCompleted(event: CollaborationCompletedEvent) {
    await this.send(event.participantUserIds, {
      type: LabifyEvents.COLLABORATION_COMPLETED,
      title: "Collaboration completed",
      body: `"${event.title}" is complete. You can now leave a review for your partners.`,
      link: `/collaborations/${event.collaborationId}`,
    });
  }

  @OnEvent(LabifyEvents.MEETING_SCHEDULED, { async: true })
  async onMeetingScheduled(event: MeetingScheduledEvent) {
    await this.send(
      event.attendeeUserIds.filter((id) => id !== event.organizerId),
      {
        type: LabifyEvents.MEETING_SCHEDULED,
        title: `Meeting invite: ${event.title}`,
        body: `You are invited to "${event.title}" on ${event.startsAt.toISOString()}${
          event.location ? ` at ${event.location}` : ""
        }.`,
        link: `/meetings/${event.meetingId}`,
        forceEmail: true,
      },
    );
  }

  @OnEvent(LabifyEvents.BADGE_AWARDED, { async: true })
  async onBadgeAwarded(event: BadgeAwardedEvent) {
    await this.send([event.userId], {
      type: LabifyEvents.BADGE_AWARDED,
      title: `Badge earned: ${event.name}`,
      body: `You earned the "${event.name}" badge.`,
      link: `/profile`,
    });
  }

  @OnEvent(LabifyEvents.ACCOUNT_STATUS_CHANGED, { async: true })
  async onAccountStatusChanged(event: AccountStatusChangedEvent) {
    await this.send([event.userId], {
      type: LabifyEvents.ACCOUNT_STATUS_CHANGED,
      title: `Account ${event.status.toLowerCase()}`,
      body: `An administrator changed your account status to ${event.status}.`,
      forceEmail: true,
    });
  }

  @OnEvent(LabifyEvents.VERIFICATION_DECIDED, { async: true })
  async onVerificationDecided(event: VerificationDecidedEvent) {
    const subject = event.targetType === "lab" ? "Lab verification" : "Account verification";
    await this.send(event.notifyUserIds, {
      type: LabifyEvents.VERIFICATION_DECIDED,
      title: `${subject}: ${event.status.toLowerCase().replace(/_/g, " ")}`,
      body: `${subject} is now ${event.status}.${event.note ? ` Note: ${event.note}` : ""}`,
      link: event.targetType === "lab" ? `/labs/${event.targetId}` : `/profile`,
    });
  }

  private async labOwnerIds(labId: string): Promise<string[]> {
    const owners = await this.memberRepository.find({
      where: { labId, memberRole: LabMemberRole.OWNER },
    });
    return owners.map((owner) => owner.userId);
  }

  // A failed notification is logged and never surfaces to the original request.
  private async send(userIds: string[], input: NotifyInput) {
    try {
      await this.notifications.notify(userIds, input);
    } catch (error) {
      this.logger.warn(
        `Could not deliver "${input.type}" notification: ${
          error instanceof Error ? error.message : error
        }`,
      );
    }
  }
}
