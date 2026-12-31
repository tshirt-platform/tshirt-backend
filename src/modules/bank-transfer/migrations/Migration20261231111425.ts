import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261231111425 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "transfer_payment" add column if not exists "unrecorded" numeric not null default 0, add column if not exists "owed" numeric not null default 0, add column if not exists "raw_unrecorded" jsonb not null default '{"value":"0","precision":20}', add column if not exists "raw_owed" jsonb not null default '{"value":"0","precision":20}';`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "transfer_payment" drop column if exists "unrecorded", drop column if exists "owed", drop column if exists "raw_unrecorded", drop column if exists "raw_owed";`);
  }

}
