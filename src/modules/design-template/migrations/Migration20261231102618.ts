import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261231102618 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "design_template" ("id" text not null, "name" text not null, "kind" text check ("kind" in ('text', 'picture')) not null, "lines" jsonb null, "picture_key" text null, "picture_width" integer null, "picture_height" integer null, "thumb_key" text null, "cloth" text not null, "rank" integer not null default 0, "is_visible" boolean not null default true, "product_types" text[] not null default '{}', "product_ids" text[] not null default '{}', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "design_template_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_design_template_deleted_at" ON "design_template" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "design_template" cascade;`);
  }

}
