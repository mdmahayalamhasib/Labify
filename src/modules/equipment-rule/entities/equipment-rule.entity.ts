
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from "typeorm";

import { Equipment } from "../../equipment/entities/equipment.entity";

@Entity({ name: "equipment_rules" })
export class EquipmentRule {
  @PrimaryGeneratedColumn("uuid")
  ruleId!: string;

  @Column({ type: "uuid" })
  equipmentId!: string;
  @ManyToOne(() => Equipment)
  @JoinColumn({ name: "equipment_id" })
  equipment!: Equipment;

  @Column()
  name!: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ type: "int", nullable: true })
  maxBookingMinutes?: number;

  @Column({ type: "int", nullable: true })
  advanceBookingDays?: number;

  @Column({ type: "int", nullable: true })
  weeklyQuota?: number;

  @Column({ type: "int", nullable: true })
  bufferMinutes?: number;

  // Training the booker must confirm before booking, e.g. "Laser safety".
  @Column({ type: "varchar", nullable: true })
  requiredTraining?: string | null;

  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
