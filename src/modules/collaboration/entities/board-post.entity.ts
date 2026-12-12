import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Lab } from "../../labs/entities/lab.entity";
import { User } from "../../users/entities/user.entity";
import { BoardPostKind, BoardPostStatus } from "../enums/collaboration.enums";

@Entity({ name: "board_posts" })
export class BoardPost {
  @PrimaryGeneratedColumn("uuid")
  postId!: string;

  @Column({ type: "uuid" })
  authorId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "author_id" })
  author?: User;

  @Column({ type: "uuid", nullable: true })
  labId?: string | null;

  @ManyToOne(() => Lab, { onDelete: "SET NULL" })
  @JoinColumn({ name: "lab_id" })
  lab?: Lab | null;

  @Column()
  title!: string;

  @Column({ type: "text" })
  description!: string;

  @Column({ type: "varchar" })
  kind!: BoardPostKind;

  @Column({ type: "text", array: true, default: () => "'{}'" })
  skills!: string[];

  @Column({ type: "varchar", default: BoardPostStatus.OPEN })
  status!: BoardPostStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
