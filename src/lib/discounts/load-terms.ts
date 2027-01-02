import { ORDER_TERMS_MODULE } from "../../modules/order-terms"
import type OrderTermsService from "../../modules/order-terms/service"
import type { Refused } from "../refusal"
import { promotions, type Scope } from "./cart"
import { codeRow, termOf, tiersAt, type PromotionRow, type TermPromotion, type Terms } from "./terms"
import { isTierCode, TIER_CODES } from "./tiers"

interface Held { adjustments?: ({ code?: string | null; promotion_id?: string | null; amount?: unknown } | null)[] | null }

export interface TermsOrder {
  id: string
  created_at: string | Date
  items?: (Held | null)[] | null
  shipping_methods?: (Held | null)[] | null
  promotions?: ({ id?: string; code?: string | null } | null)[] | null
}

export const TERMS_FIELDS = [
  "id", "created_at", "promotions.id", "promotions.code",
  "items.adjustments.amount", "shipping_methods.adjustments.amount",
  "items.adjustments.code", "items.adjustments.promotion_id", "shipping_methods.adjustments.code", "shipping_methods.adjustments.promotion_id",
]

const RELATIONS = [
  "rules", "rules.values", "application_method", "application_method.target_rules", "application_method.target_rules.values",
  "application_method.buy_rules", "application_method.buy_rules.values",
]

/** Written off promotions are read too: an order keeps a code the shop has deleted since */
async function rowsOf(scope: Scope, code: object): Promise<PromotionRow[]> {
  const filters = { code } as Parameters<ReturnType<typeof promotions>["listPromotions"]>[0]
  return (await promotions(scope).listPromotions(filters, { relations: RELATIONS, withDeleted: true, take: 500 })) as unknown as PromotionRow[]
}

const gone = (code: string): Refused => ({
  code: "edit_discount_unknown",
  message: `Không tính lại được giảm giá của đơn: mã ${code} không còn trong hệ thống. Hãy huỷ thay đổi này, hoặc huỷ đơn và đặt lại.`,
})

const heldBy = (order: TermsOrder) => [...(order.items ?? []), ...(order.shipping_methods ?? [])].flatMap((l) => l?.adjustments ?? [])

/** What each code of an order takes off, which is what Medusa counts as its use */
export function usesOf(order: TermsOrder): Record<string, number> {
  const uses: Record<string, number> = {}
  for (const a of heldBy(order)) if (a?.code && !isTierCode(a.code)) uses[a.code] = (uses[a.code] ?? 0) + Number(a.amount ?? 0)
  return uses
}

async function build(scope: Scope, order: TermsOrder, at: Date): Promise<Terms | { refused: Refused }> {
  const held = heldBy(order)
  const codes = new Set([...held, ...(order.promotions ?? [])].flatMap((a) => a?.code ?? []))
  const linked = new Set([...held.map((a) => a?.promotion_id), ...(order.promotions ?? []).map((p) => p?.id)].flatMap((id) => id ?? []))

  const own = [...codes].filter((code) => !isTierCode(code))
  const tiers = tiersAt(await rowsOf(scope, { $like: TIER_CODES }).then((rows) => rows.filter((r) => r.is_automatic && isTierCode(r.code))), at, [...codes].filter(isTierCode))
  const known = own.length > 0 ? await rowsOf(scope, { $in: own }) : []
  const found: TermPromotion[] = []
  for (const code of own) {
    const row = codeRow(known, code, linked, at)
    const term = row && termOf(row)
    if (!term) return { refused: gone(code) }
    found.push(term)
  }
  return {
    combine: !tiers.some((t) => t.metadata?.combine === false),
    promotions: [...tiers.flatMap((t) => termOf(t) ?? []), ...found],
    uses: usesOf(order),
  }
}

/**
 * Notes the discounts of an order the first time it is asked for, which is right after it was placed. `placed` is that
 * moment: a draft was made earlier. Asked for later, the day the order was made is all there is to go by.
 */
export async function termsOfOrder(scope: Scope, order: TermsOrder, placed = new Date(order.created_at)): Promise<Terms | { refused: Refused }> {
  const service = scope.resolve(ORDER_TERMS_MODULE) as OrderTermsService
  const known = await service.find(order.id)
  if (known) return known
  const terms = await build(scope, order, placed)
  return "refused" in terms ? terms : service.keep(order.id, terms)
}
