import type { MedusaContainer } from "@medusajs/framework/types"
import { ORDER_TERMS_MODULE } from "../../modules/order-terms"
import type OrderTermsService from "../../modules/order-terms/service"
import { loadSnapshot } from "../emails/order"
import { promotions, type Scope } from "./cart"
import { termsOfOrder, TERMS_FIELDS, usesOf, type TermsOrder } from "./load-terms"
import type { Terms } from "./terms"

type Order = TermsOrder & { cart?: { id?: string; email?: string | null; customer_id?: string | null } | null }
type Use = { id: string; code: string; amount: number }

/** What was counted when the order was placed, under the codes the promotions have now */
async function stillCounted(scope: Scope, terms: Terms, uses: Record<string, number>): Promise<Use[]> {
  const used = terms.promotions.filter((p) => uses[p.code] !== undefined)
  if (used.length === 0) return []
  const filters = { id: used.map((p) => p.id) } as Parameters<ReturnType<typeof promotions>["listPromotions"]>[0]
  const known = new Map((await promotions(scope).listPromotions(filters, { take: used.length })).map((p) => [p.id, p.code ?? ""]))
  return used.filter((p) => known.has(p.id)).map((p) => ({ id: p.id, code: known.get(p.id) ?? p.code, amount: uses[p.code] }))
}

/**
 * Medusa counts a code as used when an order is placed and leaves it at that when the order is cancelled, so made-up
 * orders could use up a campaign. This gives the use back, once per order, however often it is called.
 */
export async function giveBackUses(scope: Scope, orderId: string): Promise<boolean> {
  if (!(await loadSnapshot(scope, orderId))?.canceled) return false
  const { data } = await scope.resolve("query").graph({ entity: "order", fields: [...TERMS_FIELDS, "cart.id", "cart.email", "cart.customer_id"], filters: { id: orderId } })
  const order = data[0] as unknown as Order
  // Only a cart that becomes an order is counted. A draft an admin made never was
  if (!order.cart?.id) return false
  const terms = await termsOfOrder(scope, order)
  if ("refused" in terms) return false

  const service = scope.resolve(ORDER_TERMS_MODULE) as OrderTermsService
  if (!(await service.claimUses(orderId))) return false
  try {
    const uses = await stillCounted(scope, terms, terms.uses ?? usesOf(order))
    // Counted for the customer of the cart, whoever an admin has made the order out to since
    if (uses.length > 0) await promotions(scope).giveBack(uses, { customer_id: order.cart.customer_id ?? null, customer_email: order.cart.email ?? null })
    return uses.length > 0
  } catch (e) {
    await service.leaveUses(orderId)
    throw e
  }
}

/** For callers in the middle of something more important: what goes wrong is found again by the job */
export async function giveBackSoon(scope: Scope, orderId: string): Promise<void> {
  await giveBackUses(scope, orderId).catch((e: unknown) => {
    console.error(`[discounts] The codes of order ${orderId} are left to the next round: ${e instanceof Error ? e.message : String(e)}`)
  })
}

const CANCELLED = `
  select t.order_id from order_terms t join "order" o on o.id = t.order_id
  where t.uses_returned_at is null and t.deleted_at is null and (o.canceled_at >= ? or exists (
    select 1 from print_job j where j.order_id = t.order_id and j.status = 'cancelled' and j.deleted_at is null and j.updated_at >= ?))`

/** Finds cancelled orders whose event was lost */
export async function sweepUses(container: MedusaContainer, now = Date.now()): Promise<void> {
  const from = new Date(now - 24 * 3600_000)
  const { rows } = (await container.resolve("__pg_connection__").raw(CANCELLED, [from, from])) as { rows: { order_id: string }[] }
  for (const { order_id } of rows) await giveBackSoon(container, order_id)
}
