import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { AgreementItemKind } from "../enums/collaboration.enums";
import { Collaboration } from "./collaboration.entity";

@Entity({ name: "agreement_items" })
export class AgreementItem {
  @PrimaryGeneratedColumn("uuid")
  itemId!: string;

  @Column({ type: "uuid" })
  collaborationId!: string;

  @ManyToOne(() => Collaboration, (collaboration) => collaboration.items, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "collaboration_id" })
  collaboration?: Collaboration;

  @Column({ type: "varchar" })
  kind!: AgreementItemKind;

  @Column({ type: "text", default: "" })
  content!: string;

  // Participants who agreed to the current content; editing the content clears it.
  @Column({ type: "uuid", array: true, default: () => "'{}'" })
  agreedByUserIds!: string[];

  // Set once every participant has agreed.
  @Column({ type: "timestamp", nullable: true })
  agreedAt?: Date | null;

  @UpdateDateColumn()
  updatedAt!: Date;
}
