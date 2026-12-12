
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from "typeorm";

import { EquipmentStatus } from "../../../common/enums/equipment-status.enum";
import { Lab } from "../../labs/entities/lab.entity";

@Entity({ name: "equipment" })
export class Equipment {
  @PrimaryGeneratedColumn("uuid")
  equipmentId!: string;

  @Column({ type: "uuid" })
  labId!: string;

  @ManyToOne(() => Lab, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "lab_id" })
  lab?: Lab;

  @Column()
  name!: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column()
  equipmentType!: string;

  @Column({ nullable: true })
  location?: string;

  @Column({ default: true })
  requiresApproval!: boolean;

  // Credits charged per booked hour.
  @Column({
    type: "numeric",
    precision: 10,
    scale: 2,
    default: 1,
    transformer: { to: (v?: number) => v, from: (v: string | null) => (v == null ? v : Number(v)) },
  })
  creditCost!: number;

  @Column({
    type: "enum",
    enum: EquipmentStatus,
    default: EquipmentStatus.AVAILABLE,
  })
  status!: EquipmentStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
