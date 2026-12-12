import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "@/modules/users/entities/user.entity";

export enum EmailTokenPurpose {
  CONFIRM_EMAIL = "CONFIRM_EMAIL",
  RESET_PASSWORD = "RESET_PASSWORD",
}

// Only a SHA-256 hash of the emailed token is stored.
@Entity({ name: "email_tokens" })
export class EmailToken {
  @PrimaryGeneratedColumn("uuid")
  tokenId!: string;

  @Column({ type: "uuid" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user?: User;

  @Index({ unique: true })
  @Column()
  tokenHash!: string;

  @Column({ type: "varchar" })
  purpose!: EmailTokenPurpose;

  @Column({ type: "timestamp" })
  expiresAt!: Date;

  @Column({ type: "timestamp", nullable: true })
  usedAt?: Date | null;

  @CreateDateColumn()
  createdAt!: Date;
}
