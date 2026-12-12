import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../../users/entities/user.entity";

export enum ReportTargetType {
  BOARD_POST = "BOARD_POST",
  COLLAB_REVIEW = "COLLAB_REVIEW",
  USER = "USER",
  LAB = "LAB",
}

export enum ReportStatus {
  OPEN = "OPEN",
  RESOLVED = "RESOLVED",
  DISMISSED = "DISMISSED",
}

@Entity({ name: "reports" })
export class Report {
  @PrimaryGeneratedColumn("uuid")
  reportId!: string;

  @Column({ type: "uuid", nullable: true })
  reporterId?: string | null;

  @ManyToOne(() => User, { onDelete: "SET NULL" })
  @JoinColumn({ name: "reporter_id" })
  reporter?: User | null;

  @Column({ type: "varchar" })
  targetType!: ReportTargetType;

  // Not a foreign key: the target may be removed while the report is kept.
  @Column({ type: "uuid" })
  targetId!: string;

  @Column({ type: "text" })
  reason!: string;

  @Column({ type: "varchar", default: ReportStatus.OPEN })
  status!: ReportStatus;

  @Column({ type: "uuid", nullable: true })
  resolvedById?: string | null;

  @Column({ type: "text", nullable: true })
  resolution?: string | null;

  @Column({ type: "timestamp", nullable: true })
  resolvedAt?: Date | null;

  @CreateDateColumn()
  createdAt!: Date;
}
