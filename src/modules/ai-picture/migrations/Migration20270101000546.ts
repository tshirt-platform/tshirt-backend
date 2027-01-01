import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270101000546 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "ai_picture_job" drop constraint if exists "ai_picture_job_request_key_unique";`);
    this.addSql(`create table if not exists "ai_picture_job" ("id" text not null, "request_key" text not null, "visitor" text not null, "address" text not null, "status" text check ("status" in ('running', 'done', 'failed')) not null, "failure" text null, "prompt" text not null, "provider" text not null, "quality" text not null, "charged" integer not null, "files" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ai_picture_job_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ai_picture_job_request_key_unique" ON "ai_picture_job" ("request_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ai_picture_job_deleted_at" ON "ai_picture_job" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ai_picture_job_created_at" ON "ai_picture_job" ("created_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "ai_picture_job" cascade;`);
  }

}
