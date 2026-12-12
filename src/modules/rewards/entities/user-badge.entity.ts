import {
  CreateDateColumn,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";
import { User } from "../../users/entities/user.entity";
import { Badge } from "./badge.entity";

@Entity({ name: "user_badges" })
@Unique("UQ_user_badges_user_badge", ["userId", "badgeId"])
export class UserBadge {
  @PrimaryGeneratedColumn("uuid")
  userBadgeId!: string;

  @Column({ type: "uuid" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user?: User;

  @Column({ type: "uuid" })
  badgeId!: string;

  @ManyToOne(() => Badge, { onDelete: "CASCADE" })
  @JoinColumn({ name: "badge_id" })
  badge?: Badge;

  @CreateDateColumn()
  awardedAt!: Date;
}
