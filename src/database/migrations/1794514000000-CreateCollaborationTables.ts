import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateCollaborationTables1794514000000 implements MigrationInterface {
  name = "CreateCollaborationTables1794514000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "board_posts" (
        "post_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "author_id" uuid NOT NULL,
        "lab_id" uuid,
        "title" character varying NOT NULL,
        "description" text NOT NULL,
        "kind" character varying NOT NULL,
        "skills" text array NOT NULL DEFAULT '{}',
        "status" character varying NOT NULL DEFAULT 'OPEN',
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_board_posts_post_id" PRIMARY KEY ("post_id"),
        CONSTRAINT "FK_board_posts_author_id" FOREIGN KEY ("author_id") REFERENCES "users"("user_id") ON DELETE CASCADE,
        CONSTRAINT "FK_board_posts_lab_id" FOREIGN KEY ("lab_id") REFERENCES "labs"("lab_id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "proposals" (
        "proposal_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "post_id" uuid NOT NULL,
        "sender_id" uuid NOT NULL,
        "message" text NOT NULL,
        "status" character varying NOT NULL DEFAULT 'PENDING',
        "decided_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_proposals_proposal_id" PRIMARY KEY ("proposal_id"),
        CONSTRAINT "FK_proposals_post_id" FOREIGN KEY ("post_id") REFERENCES "board_posts"("post_id") ON DELETE CASCADE,
        CONSTRAINT "FK_proposals_sender_id" FOREIGN KEY ("sender_id") REFERENCES "users"("user_id") ON DELETE CASCADE
      )
    `);
    // One open proposal per sender per post.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_proposals_pending_sender" ON "proposals" ("post_id", "sender_id") WHERE "status" = 'PENDING'`,
    );
    await queryRunner.query(`
      CREATE TABLE "collaborations" (
        "collaboration_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "post_id" uuid,
        "proposal_id" uuid NOT NULL,
        "title" character varying NOT NULL,
        "status" character varying NOT NULL DEFAULT 'ACTIVE',
        "completed_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_collaborations_collaboration_id" PRIMARY KEY ("collaboration_id"),
        CONSTRAINT "UQ_collaborations_proposal_id" UNIQUE ("proposal_id"),
        CONSTRAINT "FK_collaborations_post_id" FOREIGN KEY ("post_id") REFERENCES "board_posts"("post_id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "collab_participants" (
        "participant_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "collaboration_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role" character varying NOT NULL,
        "joined_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_collab_participants_participant_id" PRIMARY KEY ("participant_id"),
        CONSTRAINT "UQ_collab_participants_collab_user" UNIQUE ("collaboration_id", "user_id"),
        CONSTRAINT "FK_collab_participants_collaboration_id" FOREIGN KEY ("collaboration_id") REFERENCES "collaborations"("collaboration_id") ON DELETE CASCADE,
        CONSTRAINT "FK_collab_participants_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "agreement_items" (
        "item_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "collaboration_id" uuid NOT NULL,
        "kind" character varying NOT NULL,
        "content" text NOT NULL DEFAULT '',
        "agreed_by_user_ids" uuid array NOT NULL DEFAULT '{}',
        "agreed_at" TIMESTAMP,
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_agreement_items_item_id" PRIMARY KEY ("item_id"),
        CONSTRAINT "FK_agreement_items_collaboration_id" FOREIGN KEY ("collaboration_id") REFERENCES "collaborations"("collaboration_id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "collab_reviews" (
        "review_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "collaboration_id" uuid NOT NULL,
        "reviewer_id" uuid NOT NULL,
        "reviewee_id" uuid NOT NULL,
        "rating" integer NOT NULL,
        "comment" text,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_collab_reviews_review_id" PRIMARY KEY ("review_id"),
        CONSTRAINT "UQ_collab_reviews_collab_reviewer_reviewee" UNIQUE ("collaboration_id", "reviewer_id", "reviewee_id"),
        CONSTRAINT "CHK_collab_reviews_rating" CHECK ("rating" BETWEEN 1 AND 5),
        CONSTRAINT "FK_collab_reviews_collaboration_id" FOREIGN KEY ("collaboration_id") REFERENCES "collaborations"("collaboration_id") ON DELETE CASCADE,
        CONSTRAINT "FK_collab_reviews_reviewer_id" FOREIGN KEY ("reviewer_id") REFERENCES "users"("user_id") ON DELETE CASCADE,
        CONSTRAINT "FK_collab_reviews_reviewee_id" FOREIGN KEY ("reviewee_id") REFERENCES "users"("user_id") ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "collab_reviews"`);
    await queryRunner.query(`DROP TABLE "agreement_items"`);
    await queryRunner.query(`DROP TABLE "collab_participants"`);
    await queryRunner.query(`DROP TABLE "collaborations"`);
    await queryRunner.query(`DROP INDEX "UQ_proposals_pending_sender"`);
    await queryRunner.query(`DROP TABLE "proposals"`);
    await queryRunner.query(`DROP TABLE "board_posts"`);
  }
}
