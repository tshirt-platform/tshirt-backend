import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270101160319 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "order_email" drop constraint if exists "order_email_key_unique";`);
    this.addSql(`create table if not exists "order_email" ("id" text not null, "key" text not null, "order_id" text not null, "kind" text not null, "state" text check ("state" in ('pending', 'sending', 'sent', 'failed', 'skipped')) not null, "attempts" integer not null default 0, "resends" integer not null default 0, "next_try_at" timestamptz not null, "claimed_at" timestamptz null, "sent_at" timestamptz null, "error" text null, "uncertain" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_email_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_order_email_key_unique" ON "order_email" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_email_order_id" ON "order_email" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_email_deleted_at" ON "order_email" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_email_state_next_try_at" ON "order_email" ("state", "next_try_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "order_email" cascade;`);
  }

}
