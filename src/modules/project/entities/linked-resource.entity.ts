import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../../users/entities/user.entity";
import { Project } from "./project.entity";

export enum LinkedResourceKind {
  LINK = "LINK",
  FILE = "FILE",
}

@Entity({ name: "linked_resources" })
export class LinkedResource {
  @PrimaryGeneratedColumn("uuid")
  resourceId!: string;

  @Column({ type: "uuid" })
  projectId!: string;

  @ManyToOne(() => Project, { onDelete: "CASCADE" })
  @JoinColumn({ name: "project_id" })
  project?: Project;

  @Column({ type: "uuid", nullable: true })
  addedById?: string | null;

  @ManyToOne(() => User, { onDelete: "SET NULL" })
  @JoinColumn({ name: "added_by_id" })
  addedBy?: User | null;

  @Column({ type: "varchar" })
  kind!: LinkedResourceKind;

  @Column()
  title!: string;

  // External URL for links, or the /uploads path for uploaded PDFs.
  @Column()
  url!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
