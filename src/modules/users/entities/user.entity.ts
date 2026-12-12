// Author: Sazid Ahmed Ekram
import { AccountRole } from "@/common/enums/account-role.enum";
import { AccountStatus } from "@/common/enums/account-status.enum";
import { VerificationStatus } from "@/common/enums/verification-status.enum";
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity({ name: "users" })
export class User {
  @PrimaryGeneratedColumn("uuid")
  userId!: string;

  @Column()
  fullName!: string;

  @Column({ unique: true })
  email!: string;

  // Keep the password hash private; controllers return only safe user fields.
  @Column({ select: false })
  passwordHash!: string;

  @Column({ type: "enum", enum: AccountRole, default: AccountRole.RESEARCHER })
  role!: AccountRole;

  @Column({ type: "timestamp", nullable: true })
  emailConfirmedAt?: Date | null;

  @Column({ type: "varchar", nullable: true })
  orcid?: string | null;

  @Column({ type: "timestamp", nullable: true })
  orcidVerifiedAt?: Date | null;

  @Column({ type: "text", array: true, default: () => "'{}'" })
  skills!: string[];

  @Column({ type: "varchar", nullable: true })
  photoPath?: string | null;

  @Column({ type: "varchar", default: VerificationStatus.UNVERIFIED })
  verificationStatus!: VerificationStatus;

  @Column({ type: "varchar", default: AccountStatus.ACTIVE })
  status!: AccountStatus;

  @Column({ default: true })
  notifyByEmail!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
