import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules, QueryContext } from "@medusajs/framework/utils"
import type { Refused } from "../refusal"
import { loadGroup } from "../site/load"
import { concerns, wrongPrices, type LinePrice, type PricedLine } from "./fee"

interface Cart {
  region_id?: string | null
  currency_code: string
  customer_id?: string | null
  completed_at?: string | Date | null
  region?: unknown
  customer?: unknown
  items?: (PricedLine & { variant_id?: string | null; quantity?: unknown })[] | null
}

const FIELDS = ["id", "region_id", "currency_code", "customer_id", "completed_at", "region.*", "customer.*", "customer.groups.*", "items.*"]

/** What Medusa asks for a variant in this cart, which can depend on how many there are */
async function askPrices(container: MedusaContainer, cart: Cart, ids: string[], quantity: number): Promise<Map<string, number>> {
  const { region_id, region, currency_code, customer_id, customer } = cart
  const { data } = await container.resolve("query").graph({
    entity: "variant", fields: ["id", "calculated_price.*"], filters: { id: ids },
    context: { calculated_price: QueryContext({ region_id, region, currency_code, customer_id, customer, quantity }) },
  })
  const rows = data as unknown as { id: string; calculated_price?: { calculated_amount?: unknown } | null }[]
  return new Map(rows.flatMap((v): [string, number][] => {
    const amount = v.calculated_price?.calculated_amount
    return amount === undefined || amount === null ? [] : [[v.id, Number(amount)]]
  }))
}

/** The lines of a cart that do not have the price they should, with that price */
async function pricesToSet(container: MedusaContainer, cartId: string): Promise<LinePrice[]> {
  const { data } = await container.resolve("query").graph({ entity: "cart", fields: FIELDS, filters: { id: cartId } })
  const cart = data[0] as unknown as Cart | undefined
  if (!cart || cart.completed_at) return []
  const fees = await loadGroup(container, "selling")
  const lines = (cart.items ?? []).filter((l) => l.variant_id && concerns(l, fees))

  const prices = new Map<number, Map<string, number>>()
  for (const quantity of new Set(lines.map((l) => Number(l.quantity ?? 1)))) {
    const ids = lines.filter((l) => Number(l.quantity ?? 1) === quantity).map((l) => l.variant_id as string)
    prices.set(quantity, await askPrices(container, cart, [...new Set(ids)], quantity))
  }
  const of = new Map(lines.map((l) => [l.id, prices.get(Number(l.quantity ?? 1))?.get(l.variant_id as string) ?? null]))
  return wrongPrices(lines, (line) => of.get(line.id) ?? null, fees)
}

/** Puts the fees of the designs on the prices of a cart. Discounts and totals have to be worked out after this */
export async function applyFees(container: MedusaContainer, cartId: string): Promise<void> {
  const changes = await pricesToSet(container, cartId)
  if (changes.length > 0) await container.resolve(Modules.CART).updateLineItems(changes)
}

const CHANGED: Refused = { code: "price_changed", message: "Giá của đơn vừa thay đổi. Hãy xem lại số tiền rồi đặt hàng lần nữa." }

/** Why a cart may not become an order at the prices it has: the shop may have changed a fee since */
export const feeRefusal = async (container: MedusaContainer, cartId: string): Promise<Refused | null> =>
  (await pricesToSet(container, cartId)).length > 0 ? CHANGED : null
