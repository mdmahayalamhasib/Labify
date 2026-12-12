import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "notifications" })
@Index("IDX_notifications_user_created", ["userId", "createdAt"])
export class Notification {
  @PrimaryGeneratedColumn("uuid")
  notificationId!: string;

  @Column({ type: "uuid" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user?: User;

  // Event name that produced it, e.g. "booking.status_changed".
  @Column()
  type!: string;

  @Column()
  title!: string;

  @Column({ type: "text" })
  body!: string;

  // Frontend path the notification opens, e.g. "/bookings/<id>".
  @Column({ type: "varchar", nullable: true })
  link?: string | null;

  @Column({ type: "timestamp", nullable: true })
  readAt?: Date | null;

  @CreateDateColumn()
  createdAt!: Date;
}
