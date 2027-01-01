import type { MedusaContainer } from "@medusajs/framework/types"
import { keepMentioned, MIN_DAYS } from "./plan"

const PAGE = 1000

/**
 * Everything that can need a design file, as text. Orders and print jobs count whatever became of them, and so does
 * every item in a cart, ordered or not: a customer may come back to a cart after months and order it. An item taken
 * out of a cart counts a little longer, because the store offers to undo that.
 */
const PLACES: { table: string; text: string; where: string }[] = [
  { table: '"order"', text: "metadata::text", where: "metadata is not null" },
  { table: "order_line_item", text: "metadata::text", where: "metadata is not null" },
  { table: "order_item", text: "metadata::text", where: "metadata is not null" },
  { table: "order_change_action", text: "details::text", where: "details is not null" },
  { table: "print_job", text: "row_to_json(t)::text", where: "true" },
  { table: "cart", text: "metadata::text", where: "metadata is not null" },
  {
    table: "cart_line_item", text: "metadata::text",
    where: `metadata is not null and (deleted_at is null or deleted_at > now() - interval '${MIN_DAYS} days')`,
  },
]

/** Takes the designs that are still needed out of `candidates`. Throws when a place cannot be read: then nothing is known */
export async function keepReferenced(container: MedusaContainer, candidates: Set<string>): Promise<number> {
  const db = container.resolve("__pg_connection__")
  let found = 0
  for (const { table, text, where } of PLACES) {
    let after = ""
    while (true) {
      const { rows } = (await db.raw(
        `select id, ${text} as said from ${table} t where ${where} and id > ? order by id limit ${PAGE}`, [after]
      )) as { rows: { id: string; said: string | null }[] }
      for (const { said } of rows) found += said ? keepMentioned(candidates, said) : 0
      if (rows.length < PAGE) break
      after = rows[rows.length - 1].id
    }
  }
  return found
}

/** Whether this database knows any design that was ordered */
export async function hasOrderedDesigns(container: MedusaContainer): Promise<boolean> {
  const { rows } = (await container.resolve("__pg_connection__").raw("select 1 from print_job limit 1")) as { rows: unknown[] }
  return rows.length > 0
}
