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
import { ParticipantRole } from "../enums/collaboration.enums";
import { Collaboration } from "./collaboration.entity";

@Entity({ name: "collab_participants" })
@Unique("UQ_collab_participants_collab_user", ["collaborationId", "userId"])
export class CollabParticipant {
  @PrimaryGeneratedColumn("uuid")
  participantId!: string;

  @Column({ type: "uuid" })
  collaborationId!: string;

  @ManyToOne(() => Collaboration, (collaboration) => collaboration.participants, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "collaboration_id" })
  collaboration?: Collaboration;

  @Column({ type: "uuid" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user?: User;

  @Column({ type: "varchar" })
  role!: ParticipantRole;

  @CreateDateColumn()
  joinedAt!: Date;
}
