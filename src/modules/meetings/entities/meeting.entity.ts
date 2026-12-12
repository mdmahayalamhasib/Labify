import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Collaboration } from "../../collaboration/entities/collaboration.entity";
import { Project } from "../../project/entities/project.entity";
import { User } from "../../users/entities/user.entity";
import { ActionItem } from "./action-item.entity";
import { MeetingAttendee } from "./meeting-attendee.entity";

export enum MeetingStatus {
  SCHEDULED = "SCHEDULED",
  CANCELLED = "CANCELLED",
}

@Entity({ name: "meetings" })
export class Meeting {
  @PrimaryGeneratedColumn("uuid")
  meetingId!: string;

  @Column({ type: "uuid" })
  organizerId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "organizer_id" })
  organizer?: User;

  @Column()
  title!: string;

  @Column({ type: "text", nullable: true })
  agenda?: string | null;

  @Column({ type: "timestamp" })
  startsAt!: Date;

  @Column({ type: "timestamp" })
  endsAt!: Date;

  // Room or video-call link.
  @Column({ type: "varchar", nullable: true })
  location?: string | null;

  @Column({ type: "uuid", nullable: true })
  projectId?: string | null;

  @ManyToOne(() => Project, { onDelete: "SET NULL" })
  @JoinColumn({ name: "project_id" })
  project?: Project | null;

  @Column({ type: "uuid", nullable: true })
  collaborationId?: string | null;

  @ManyToOne(() => Collaboration, { onDelete: "SET NULL" })
  @JoinColumn({ name: "collaboration_id" })
  collaboration?: Collaboration | null;

  @Column({ type: "text", nullable: true })
  minutes?: string | null;

  @Column({ type: "varchar", default: MeetingStatus.SCHEDULED })
  status!: MeetingStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @OneToMany(() => MeetingAttendee, (attendee) => attendee.meeting)
  attendees!: MeetingAttendee[];

  @OneToMany(() => ActionItem, (item) => item.meeting)
  actionItems!: ActionItem[];
}
