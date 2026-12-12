import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAccountVerification1794510000000 implements MigrationInterface {
  name = "AddAccountVerification1794510000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD "email_confirmed_at" TIMESTAMP,
        ADD "orcid" character varying,
        ADD "orcid_verified_at" TIMESTAMP,
        ADD "skills" text array NOT NULL DEFAULT '{}',
        ADD "photo_path" character varying,
        ADD "verification_status" character varying NOT NULL DEFAULT 'UNVERIFIED',
        ADD "status" character varying NOT NULL DEFAULT 'ACTIVE',
        ADD "notify_by_email" boolean NOT NULL DEFAULT true
    `);
    // Accounts created before email confirmation existed stay able to sign in.
    await queryRunner.query(
      `UPDATE "users" SET "email_confirmed_at" = "created_at" WHERE "email_confirmed_at" IS NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE "email_tokens" (
        "token_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "token_hash" character varying NOT NULL,
        "purpose" character varying NOT NULL,
        "expires_at" TIMESTAMP NOT NULL,
        "used_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_email_tokens_token_id" PRIMARY KEY ("token_id"),
        CONSTRAINT "UQ_email_tokens_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "FK_email_tokens_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "email_tokens"`);
    await queryRunner.query(`
      ALTER TABLE "users"
        DROP COLUMN "notify_by_email",
        DROP COLUMN "status",
        DROP COLUMN "verification_status",
        DROP COLUMN "photo_path",
        DROP COLUMN "skills",
        DROP COLUMN "orcid_verified_at",
        DROP COLUMN "orcid",
        DROP COLUMN "email_confirmed_at"
    `);
  }
}
