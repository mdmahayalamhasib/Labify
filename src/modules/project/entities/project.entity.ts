import { ProjectStatus } from "../../../common/enums/project-status.enum";
import { Milestone } from "../../milestone/entities/milestone.entity";
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity({ name: "projects" })
export class Project {
  @PrimaryGeneratedColumn("uuid")
  projectId!: string;

  @Column()
  title!: string;

  @Column({
    type: "enum",
    enum: ProjectStatus,
    default: ProjectStatus.PLANNING,
  })
  status!: ProjectStatus;

  @Column({ type: "date", nullable: true })
  dueDate?: Date;

  @OneToMany(() => Milestone, (milestone) => milestone.project)
  milestones?: Milestone[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
