export const LabifyEvents = {
  BOOKING_CREATED: "booking.created",
  BOOKING_STATUS_CHANGED: "booking.status_changed",
  PROPOSAL_CREATED: "proposal.created",
  PROPOSAL_DECIDED: "proposal.decided",
  COLLABORATION_COMPLETED: "collaboration.completed",
  REVIEW_CREATED: "review.created",
  MEETING_SCHEDULED: "meeting.scheduled",
  BADGE_AWARDED: "badge.awarded",
  ACCOUNT_STATUS_CHANGED: "account.status_changed",
  VERIFICATION_DECIDED: "verification.decided",
} as const;

export interface BookingCreatedEvent {
  bookingId: string;
  equipmentId: string;
  equipmentName: string;
  labId: string;
  userId: string;
  status: string;
  startTime: Date;
}

export interface BookingStatusChangedEvent {
  bookingId: string;
  equipmentId: string;
  equipmentName: string;
  labId: string;
  userId: string;
  previousStatus: string;
  status: string;
  changedById: string;
  startTime: Date;
  endTime: Date;
}

export interface ProposalCreatedEvent {
  proposalId: string;
  postId: string;
  postTitle: string;
  postAuthorId: string;
  senderId: string;
}

export interface ProposalDecidedEvent {
  proposalId: string;
  postId: string;
  postTitle: string;
  postAuthorId: string;
  senderId: string;
  status: string;
  collaborationId?: string;
}

export interface CollaborationCompletedEvent {
  collaborationId: string;
  title: string;
  participantUserIds: string[];
}

export interface ReviewCreatedEvent {
  reviewId: string;
  collaborationId: string;
  reviewerId: string;
}

export interface MeetingScheduledEvent {
  meetingId: string;
  title: string;
  startsAt: Date;
  location?: string;
  organizerId: string;
  attendeeUserIds: string[];
}

export interface BadgeAwardedEvent {
  userId: string;
  code: string;
  name: string;
}

export interface AccountStatusChangedEvent {
  userId: string;
  status: string;
}

export interface VerificationDecidedEvent {
  targetType: "user" | "lab";
  targetId: string;
  notifyUserIds: string[];
  status: string;
  note?: string;
}
