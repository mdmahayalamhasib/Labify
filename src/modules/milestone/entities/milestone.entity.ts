import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

import { Project } from "../../project/entities/project.entity";
import { Task } from "../../task/entities/task.entity";
import { MilestoneStatus } from "../../../common/enums/milestone-status.enum";

@Entity({ name: "milestones" })
export class Milestone {
  @PrimaryGeneratedColumn("uuid")
  milestoneId!: string;

  @Column()
  projectId!: string;

  @Column()
  title!: string;

  @Column({ type: "date", nullable: true })
  dueDate?: Date;

  @Column({
    type: "enum",
    enum: MilestoneStatus,
    default: MilestoneStatus.PENDING,
  })
  status!: MilestoneStatus;

  @ManyToOne(() => Project, (project) => project.milestones)
  @JoinColumn({ name: "project_id" })
  project!: Project;

  @OneToMany(() => Task, (task) => task.milestone)
  tasks?: Task[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}