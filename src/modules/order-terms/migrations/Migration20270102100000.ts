import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270102100000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "order_terms" add column if not exists "uses_returned_at" timestamptz null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "order_terms" drop column if exists "uses_returned_at";`);
  }

}
