import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from "typeorm";
import { CollaborationStatus } from "../enums/collaboration.enums";
import { AgreementItem } from "./agreement-item.entity";
import { BoardPost } from "./board-post.entity";
import { CollabParticipant } from "./collab-participant.entity";

@Entity({ name: "collaborations" })
export class Collaboration {
  @PrimaryGeneratedColumn("uuid")
  collaborationId!: string;

  @Column({ type: "uuid", nullable: true })
  postId?: string | null;

  @ManyToOne(() => BoardPost, { onDelete: "SET NULL" })
  @JoinColumn({ name: "post_id" })
  post?: BoardPost | null;

  @Column({ type: "uuid", unique: true })
  proposalId!: string;

  @Column()
  title!: string;

  @Column({ type: "varchar", default: CollaborationStatus.ACTIVE })
  status!: CollaborationStatus;

  @Column({ type: "timestamp", nullable: true })
  completedAt?: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany(() => CollabParticipant, (participant) => participant.collaboration)
  participants!: CollabParticipant[];

  @OneToMany(() => AgreementItem, (item) => item.collaboration)
  items!: AgreementItem[];
}
