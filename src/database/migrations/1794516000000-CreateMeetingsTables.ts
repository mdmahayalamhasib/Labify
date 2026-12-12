import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateMeetingsTables1794516000000 implements MigrationInterface {
  name = "CreateMeetingsTables1794516000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "meetings" (
        "meeting_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "organizer_id" uuid NOT NULL,
        "title" character varying NOT NULL,
        "agenda" text,
        "starts_at" TIMESTAMP NOT NULL,
        "ends_at" TIMESTAMP NOT NULL,
        "location" character varying,
        "project_id" uuid,
        "collaboration_id" uuid,
        "minutes" text,
        "status" character varying NOT NULL DEFAULT 'SCHEDULED',
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_meetings_meeting_id" PRIMARY KEY ("meeting_id"),
        CONSTRAINT "CHK_meetings_time_range" CHECK ("ends_at" > "starts_at"),
        CONSTRAINT "FK_meetings_organizer_id" FOREIGN KEY ("organizer_id") REFERENCES "users"("user_id") ON DELETE CASCADE,
        CONSTRAINT "FK_meetings_project_id" FOREIGN KEY ("project_id") REFERENCES "projects"("project_id") ON DELETE SET NULL,
        CONSTRAINT "FK_meetings_collaboration_id" FOREIGN KEY ("collaboration_id") REFERENCES "collaborations"("collaboration_id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "meeting_attendees" (
        "attendee_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "meeting_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "response" character varying NOT NULL DEFAULT 'PENDING',
        CONSTRAINT "PK_meeting_attendees_attendee_id" PRIMARY KEY ("attendee_id"),
        CONSTRAINT "UQ_meeting_attendees_meeting_user" UNIQUE ("meeting_id", "user_id"),
        CONSTRAINT "FK_meeting_attendees_meeting_id" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("meeting_id") ON DELETE CASCADE,
        CONSTRAINT "FK_meeting_attendees_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "action_items" (
        "action_item_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "meeting_id" uuid NOT NULL,
        "description" text NOT NULL,
        "assignee_id" uuid,
        "due_date" date,
        "done" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_action_items_action_item_id" PRIMARY KEY ("action_item_id"),
        CONSTRAINT "FK_action_items_meeting_id" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("meeting_id") ON DELETE CASCADE,
        CONSTRAINT "FK_action_items_assignee_id" FOREIGN KEY ("assignee_id") REFERENCES "users"("user_id") ON DELETE SET NULL
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "action_items"`);
    await queryRunner.query(`DROP TABLE "meeting_attendees"`);
    await queryRunner.query(`DROP TABLE "meetings"`);
  }
}
