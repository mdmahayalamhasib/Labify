import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../../users/entities/user.entity";
import { ProposalStatus } from "../enums/collaboration.enums";
import { BoardPost } from "./board-post.entity";

@Entity({ name: "proposals" })
export class Proposal {
  @PrimaryGeneratedColumn("uuid")
  proposalId!: string;

  @Column({ type: "uuid" })
  postId!: string;

  @ManyToOne(() => BoardPost, { onDelete: "CASCADE" })
  @JoinColumn({ name: "post_id" })
  post?: BoardPost;

  @Column({ type: "uuid" })
  senderId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "sender_id" })
  sender?: User;

  @Column({ type: "text" })
  message!: string;

  @Column({ type: "varchar", default: ProposalStatus.PENDING })
  status!: ProposalStatus;

  @Column({ type: "timestamp", nullable: true })
  decidedAt?: Date | null;

  @CreateDateColumn()
  createdAt!: Date;
}
