import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270102040000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "print_job" add column if not exists "group" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "print_job" drop column if exists "group";`);
  }

}
