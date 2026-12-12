import { MigrationInterface, QueryRunner } from "typeorm";

export class AddQuotaAndBufferToEquipmentRules1794509000000
  implements MigrationInterface
{
  name = "AddQuotaAndBufferToEquipmentRules1794509000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "equipment_rules" ADD "weekly_quota" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "equipment_rules" ADD "buffer_minutes" integer`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "equipment_rules" DROP COLUMN "buffer_minutes"`,
    );
    await queryRunner.query(
      `ALTER TABLE "equipment_rules" DROP COLUMN "weekly_quota"`,
    );
  }
}
