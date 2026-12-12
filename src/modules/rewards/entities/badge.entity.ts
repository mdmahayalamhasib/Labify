import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ name: "badges" })
export class Badge {
  @PrimaryGeneratedColumn("uuid")
  badgeId!: string;

  @Column({ unique: true })
  code!: string;

  @Column()
  name!: string;

  @Column({ type: "text" })
  description!: string;
}
