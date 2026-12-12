import { MigrationInterface, QueryRunner } from "typeorm";

export class AddLabLogoAndVerification1794511000000 implements MigrationInterface {
  name = "AddLabLogoAndVerification1794511000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "labs"
        ADD "logo_path" character varying,
        ADD "verification_status" character varying NOT NULL DEFAULT 'UNVERIFIED'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "labs"
        DROP COLUMN "verification_status",
        DROP COLUMN "logo_path"
    `);
  }
}
