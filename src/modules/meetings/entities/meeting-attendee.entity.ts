import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { User } from "../../users/entities/user.entity";
import { Meeting } from "./meeting.entity";

export enum AttendeeResponse {
  PENDING = "PENDING",
  ACCEPTED = "ACCEPTED",
  DECLINED = "DECLINED",
  TENTATIVE = "TENTATIVE",
}

@Entity({ name: "meeting_attendees" })
@Unique("UQ_meeting_attendees_meeting_user", ["meetingId", "userId"])
export class MeetingAttendee {
  @PrimaryGeneratedColumn("uuid")
  attendeeId!: string;

  @Column({ type: "uuid" })
  meetingId!: string;

  @ManyToOne(() => Meeting, (meeting) => meeting.attendees, { onDelete: "CASCADE" })
  @JoinColumn({ name: "meeting_id" })
  meeting?: Meeting;

  @Column({ type: "uuid" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user?: User;

  @Column({ type: "varchar", default: AttendeeResponse.PENDING })
  response!: AttendeeResponse;
}
