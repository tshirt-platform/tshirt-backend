import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261231102746 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "transfer_payment" drop constraint if exists "transfer_payment_code_unique";`);
    this.addSql(`alter table if exists "transfer_payment" drop constraint if exists "transfer_payment_order_id_unique";`);
    this.addSql(`alter table if exists "bank_transaction" drop constraint if exists "bank_transaction_api_id_unique";`);
    this.addSql(`alter table if exists "bank_transaction" drop constraint if exists "bank_transaction_webhook_id_unique";`);
    this.addSql(`create table if not exists "bank_transaction" ("id" text not null, "webhook_id" text null, "api_id" text null, "status" text check ("status" in ('matched', 'unmatched', 'wrong_account', 'outgoing', 'ignored')) not null, "review" boolean not null default false, "transfer_payment_id" text null, "order_id" text null, "bank" text not null, "account_number" text not null, "sub_account" text not null, "direction" text check ("direction" in ('in', 'out')) not null, "amount" numeric not null, "code" text null, "content" text not null, "description" text not null, "reference" text not null, "happened_at" timestamptz not null, "handled_by" text null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "bank_transaction_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_bank_transaction_webhook_id_unique" ON "bank_transaction" ("webhook_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_bank_transaction_api_id_unique" ON "bank_transaction" ("api_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bank_transaction_status" ON "bank_transaction" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bank_transaction_transfer_payment_id" ON "bank_transaction" ("transfer_payment_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bank_transaction_happened_at" ON "bank_transaction" ("happened_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bank_transaction_deleted_at" ON "bank_transaction" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "transfer_payment" ("id" text not null, "order_id" text not null, "code" text not null, "plan" text check ("plan" in ('deposit', 'full')) not null, "percent" integer null, "total" numeric not null, "due" numeric not null, "released_at" timestamptz null, "confirmed_total" numeric null, "confirmed_by" text null, "confirmed_note" text null, "confirmed_at" timestamptz null, "returned_total" numeric not null default 0, "returned_by" text null, "returned_note" text null, "returned_at" timestamptz null, "unsettled" boolean not null default false, "raw_total" jsonb not null, "raw_due" jsonb not null, "raw_confirmed_total" jsonb null, "raw_returned_total" jsonb not null default '{"value":"0","precision":20}', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "transfer_payment_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_transfer_payment_order_id_unique" ON "transfer_payment" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_transfer_payment_code_unique" ON "transfer_payment" ("code") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_transfer_payment_released_at" ON "transfer_payment" ("released_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_transfer_payment_deleted_at" ON "transfer_payment" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "bank_transaction" cascade;`);

    this.addSql(`drop table if exists "transfer_payment" cascade;`);
  }

}
