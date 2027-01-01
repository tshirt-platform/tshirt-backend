import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270101172920 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "order_email" add column if not exists "by_hand" boolean not null default false, add column if not exists "event_at" timestamptz null;`);
    // Until now every email was written down as soon as its event was seen
    this.addSql(`update "order_email" set "event_at" = "created_at", "by_hand" = "resends" > 0 where "event_at" is null;`);
    // The default serves a server of the version before, which may still be writing while this one starts
    this.addSql(`alter table if exists "order_email" alter column "event_at" set default now(), alter column "event_at" set not null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "order_email" drop column if exists "by_hand", drop column if exists "event_at";`);
  }

}
