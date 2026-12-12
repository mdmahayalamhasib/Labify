import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateLinkedResourcesTable1794515000000 implements MigrationInterface {
  name = "CreateLinkedResourcesTable1794515000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "linked_resources" (
        "resource_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "project_id" uuid NOT NULL,
        "added_by_id" uuid,
        "kind" character varying NOT NULL,
        "title" character varying NOT NULL,
        "url" character varying NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_linked_resources_resource_id" PRIMARY KEY ("resource_id"),
        CONSTRAINT "FK_linked_resources_project_id" FOREIGN KEY ("project_id") REFERENCES "projects"("project_id") ON DELETE CASCADE,
        CONSTRAINT "FK_linked_resources_added_by_id" FOREIGN KEY ("added_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "linked_resources"`);
  }
}
