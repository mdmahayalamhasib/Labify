import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBookingSafeguards1794512000000 implements MigrationInterface {
  name = "AddBookingSafeguards1794512000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);
    // Two active bookings on the same equipment can never overlap, even when
    // concurrent requests both pass the service-level check.
    await queryRunner.query(`
      ALTER TABLE "bookings"
        ADD CONSTRAINT "EX_bookings_no_overlap"
        EXCLUDE USING gist (
          "equipment_id" WITH =,
          tsrange("start_time", "end_time") WITH &&
        ) WHERE ("status" IN ('PENDING', 'APPROVED'))
    `);
    await queryRunner.query(
      `ALTER TABLE "equipment" ADD "credit_cost" numeric(10,2) NOT NULL DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "equipment_rules" ADD "required_training" character varying`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "equipment_rules" DROP COLUMN "required_training"`);
    await queryRunner.query(`ALTER TABLE "equipment" DROP COLUMN "credit_cost"`);
    await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "EX_bookings_no_overlap"`);
  }
}
