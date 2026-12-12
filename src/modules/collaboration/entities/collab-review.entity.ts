import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";
import { User } from "../../users/entities/user.entity";
import { Collaboration } from "./collaboration.entity";

@Entity({ name: "collab_reviews" })
@Unique("UQ_collab_reviews_collab_reviewer_reviewee", [
  "collaborationId",
  "reviewerId",
  "revieweeId",
])
export class CollabReview {
  @PrimaryGeneratedColumn("uuid")
  reviewId!: string;

  @Column({ type: "uuid" })
  collaborationId!: string;

  @ManyToOne(() => Collaboration, { onDelete: "CASCADE" })
  @JoinColumn({ name: "collaboration_id" })
  collaboration?: Collaboration;

  @Column({ type: "uuid" })
  reviewerId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "reviewer_id" })
  reviewer?: User;

  @Column({ type: "uuid" })
  revieweeId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "reviewee_id" })
  reviewee?: User;

  @Column({ type: "int" })
  rating!: number;

  @Column({ type: "text", nullable: true })
  comment?: string | null;

  @CreateDateColumn()
  createdAt!: Date;
}
