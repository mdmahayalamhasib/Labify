import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateReportsTable1794518000000 implements MigrationInterface {
  name = "CreateReportsTable1794518000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "reports" (
        "report_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "reporter_id" uuid,
        "target_type" character varying NOT NULL,
        "target_id" uuid NOT NULL,
        "reason" text NOT NULL,
        "status" character varying NOT NULL DEFAULT 'OPEN',
        "resolved_by_id" uuid,
        "resolution" text,
        "resolved_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_reports_report_id" PRIMARY KEY ("report_id"),
        CONSTRAINT "FK_reports_reporter_id" FOREIGN KEY ("reporter_id") REFERENCES "users"("user_id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_reports_status" ON "reports" ("status")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_reports_status"`);
    await queryRunner.query(`DROP TABLE "reports"`);
  }
}
