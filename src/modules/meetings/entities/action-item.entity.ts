import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../../users/entities/user.entity";
import { Meeting } from "./meeting.entity";

@Entity({ name: "action_items" })
export class ActionItem {
  @PrimaryGeneratedColumn("uuid")
  actionItemId!: string;

  @Column({ type: "uuid" })
  meetingId!: string;

  @ManyToOne(() => Meeting, (meeting) => meeting.actionItems, { onDelete: "CASCADE" })
  @JoinColumn({ name: "meeting_id" })
  meeting?: Meeting;

  @Column({ type: "text" })
  description!: string;

  @Column({ type: "uuid", nullable: true })
  assigneeId?: string | null;

  @ManyToOne(() => User, { onDelete: "SET NULL" })
  @JoinColumn({ name: "assignee_id" })
  assignee?: User | null;

  @Column({ type: "date", nullable: true })
  dueDate?: string | null;

  @Column({ default: false })
  done!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
