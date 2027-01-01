import { Modules } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import type ShopPromotionService from "../../modules/shop-promotion/service"
import type { Refused } from "../refusal"
import type { Adjustment } from "./compute"

export type Scope = Pick<MedusaContainer, "resolve">
export const promotions = (scope: Scope): ShopPromotionService => scope.resolve(Modules.PROMOTION) as unknown as ShopPromotionService

interface HeldAdjustment {
  code?: string | null
  amount?: unknown
}

interface Line {
  id: string
  adjustments?: (HeldAdjustment | null)[] | null
}

export interface DiscountCart {
  id: string
  currency_code: string
  email?: string | null
  completed_at?: string | Date | null
  item_subtotal?: unknown
  items?: Line[] | null
  shipping_methods?: Line[] | null
  promotions?: ({ code?: string | null } | null)[] | null
}

/** What Medusa loads itself before it works out promotions, so that both come to the same answer */
const FIELDS = [
  "id", "email", "currency_code", "quantity", "subtotal", "original_item_total", "item_total", "locale", "total",
  "original_item_subtotal", "item_subtotal", "shipping_subtotal", "region_id", "metadata", "completed_at", "sales_channel_id",
  "region.*", "items.*", "items.product.id", "items.product.is_giftcard", "items.product.collection_id",
  "items.product.categories.id", "items.product.tags.id", "items.product.type_id", "items.product.weight",
  "items.variant.id", "items.variant.product.id", "items.variant.weight", "items.variant.material",
  "items.adjustments.*", "items.tax_lines.*", "shipping_address.*", "shipping_methods.*", "shipping_methods.adjustments.*",
  "shipping_methods.tax_lines.*", "shipping_methods.shipping_option.shipping_option_type_id",
  "shipping_methods.shipping_option.shipping_profile_id", "customer.*", "customer.groups.*", "promotions.id", "promotions.code",
]

export async function loadCart(scope: Scope, id: string): Promise<DiscountCart | null> {
  const { data } = await scope.resolve("query").graph({ entity: "cart", fields: FIELDS, filters: { id } })
  return (data[0] as unknown as DiscountCart | undefined) ?? null
}

type Context = Parameters<ShopPromotionService["computeActions"]>[1]
const contextOf = (cart: DiscountCart): Context =>
  ({ ...cart, items: cart.items ?? [], shipping_methods: cart.shipping_methods ?? [] }) as unknown as Context

/** What the cart would get today with these codes */
export async function computeFor(scope: Scope, cart: DiscountCart, codes: string[]): Promise<Adjustment[]> {
  return (await promotions(scope).computeActions(codes, contextOf(cart))) as unknown as Adjustment[]
}

/** Whether a code would take something off if the shop gave nothing for the quantity */
export async function worksAlone(scope: Scope, cart: DiscountCart, code: string): Promise<boolean> {
  const actions = (await promotions(scope).computeAlone(code, contextOf(cart))) as unknown as Adjustment[]
  return actions.some((a) => a.code === code && a.action.startsWith("add"))
}

const key = (line: string, code: string | null | undefined) => `${line} ${code ?? ""}`

/** Amounts per line and code, without what comes to nothing */
function amounts(rows: { line: string; code?: string | null; amount?: unknown }[]): Map<string, number> {
  const sums = new Map<string, number>()
  for (const r of rows) sums.set(key(r.line, r.code), (sums.get(key(r.line, r.code)) ?? 0) + Number(r.amount ?? 0))
  return new Map([...sums].filter(([, n]) => n >= 0.5))
}

/** Whether the discounts written on the cart are still those it would get now */
export function sameDiscounts(cart: DiscountCart, now: Adjustment[]): boolean {
  const lines = [...(cart.items ?? []), ...(cart.shipping_methods ?? [])]
  const held = amounts(lines.flatMap((l) => (l.adjustments ?? []).flatMap((a) => (a?.code ? [{ line: l.id, ...a }] : []))))
  const due = amounts(now.filter((a) => a.action.startsWith("add")).map((a) => ({ ...a, line: a.item_id ?? a.shipping_method_id ?? "" })))
  return held.size === due.size && [...held].every(([k, n]) => Math.abs(n - (due.get(k) ?? 0)) < 0.5)
}

const CHANGED: Refused = { code: "discount_changed", message: "Mức giảm giá của đơn vừa thay đổi. Hãy xem lại số tiền rồi đặt hàng lần nữa." }

/**
 * Why a cart may not become an order with the discounts it carries. Medusa works promotions
 * out when a cart changes and not when it is completed, so a code that ran out or a discount by quantity the shop
 * has changed since would still count. For the `validate` hook of completeCartWorkflow.
 */
export async function discountRefusal(scope: Scope, cartId: string): Promise<Refused | null> {
  const cart = await loadCart(scope, cartId)
  // Completing again returns the order that exists already
  if (!cart || cart.completed_at) return null
  const codes = (cart.promotions ?? []).flatMap((p) => p?.code ?? [])
  return sameDiscounts(cart, await computeFor(scope, cart, codes)) ? null : CHANGED
}
