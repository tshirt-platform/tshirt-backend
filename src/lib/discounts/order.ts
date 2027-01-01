import { tierFrom } from "./tiers"

/** One discount of an order */
export interface OrderDiscount {
  code: string
  /** For a discount by quantity: the number of pieces it starts at */
  tier_from: number | null
  amount: number
}

/** What has to be loaded of an order for its discounts */
export const DISCOUNT_FIELDS = [
  "items.adjustments.code", "items.adjustments.amount", "shipping_methods.adjustments.code", "shipping_methods.adjustments.amount",
]

type Line = { adjustments?: ({ code?: string | null; amount?: unknown } | null)[] | null } | null
export interface DiscountedOrder {
  items?: Line[] | null
  shipping_methods?: Line[] | null
}

/** What every code took off, added up over the lines and the delivery, in whole units */
export function discountsOf(order: DiscountedOrder): OrderDiscount[] {
  const sums = new Map<string, number>()
  for (const line of [...(order.items ?? []), ...(order.shipping_methods ?? [])]) {
    for (const a of line?.adjustments ?? []) if (a?.code) sums.set(a.code, (sums.get(a.code) ?? 0) + Number(a.amount ?? 0))
  }
  return [...sums].map(([code, amount]) => ({ code, tier_from: tierFrom(code), amount: Math.round(amount) })).filter((d) => d.amount > 0)
}

/** For the admin. The store has its own words */
export const discountLabel = (d: OrderDiscount): string =>
  d.tier_from === null ? `Mã ${d.code}` : `Giảm theo số lượng (từ ${d.tier_from} sản phẩm)`
