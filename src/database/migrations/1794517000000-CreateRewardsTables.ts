import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateRewardsTables1794517000000 implements MigrationInterface {
  name = "CreateRewardsTables1794517000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "badges" (
        "badge_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "code" character varying NOT NULL,
        "name" character varying NOT NULL,
        "description" text NOT NULL,
        CONSTRAINT "PK_badges_badge_id" PRIMARY KEY ("badge_id"),
        CONSTRAINT "UQ_badges_code" UNIQUE ("code")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "user_badges" (
        "user_badge_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "badge_id" uuid NOT NULL,
        "awarded_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_badges_user_badge_id" PRIMARY KEY ("user_badge_id"),
        CONSTRAINT "UQ_user_badges_user_badge" UNIQUE ("user_id", "badge_id"),
        CONSTRAINT "FK_user_badges_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE,
        CONSTRAINT "FK_user_badges_badge_id" FOREIGN KEY ("badge_id") REFERENCES "badges"("badge_id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      INSERT INTO "badges" ("code", "name", "description") VALUES
        ('FIRST_SHARE', 'First Share', 'Shared lab equipment with another researcher for the first time.'),
        ('SHARING_CHAMPION', 'Sharing Champion', 'Shared lab equipment 10 times.'),
        ('FIRST_COLLABORATION', 'Collaborator', 'Completed a first collaboration.'),
        ('SEASONED_COLLABORATOR', 'Seasoned Collaborator', 'Completed 5 collaborations.'),
        ('HELPFUL_REVIEWER', 'Helpful Reviewer', 'Reviewed 5 collaboration partners.')
    `);
    // Earned credits pay out once per source event.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_credit_ledger_reward_once"
        ON "credit_ledger" ("user_id", "ref_type", "ref_id")
        WHERE "ref_type" IN ('equipment-share', 'proposal-review', 'collab-review', 'collab-complete')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_credit_ledger_reward_once"`);
    await queryRunner.query(`DROP TABLE "user_badges"`);
    await queryRunner.query(`DROP TABLE "badges"`);
  }
}
