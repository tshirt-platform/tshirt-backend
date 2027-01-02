import { z } from "zod"
import { isTierCode } from "./tiers"

/**
 * The discounts an order was placed with. An order that is edited later is priced by these and not by today's
 * promotions: a code it used may have expired, run out or been changed, and the shop may have other tiers by now.
 */
const ruleSchema = z.object({
  attribute: z.string(),
  operator: z.string(),
  values: z.array(z.object({ value: z.string().nullish() })),
})

const promotionSchema = z.object({
  id: z.string(),
  code: z.string(),
  type: z.string(),
  is_automatic: z.boolean(),
  rules: z.array(ruleSchema),
  application_method: z.object({
    type: z.string(),
    target_type: z.string(),
    allocation: z.string().nullish(),
    value: z.number(),
    currency_code: z.string().nullish(),
    max_quantity: z.number().nullish(),
    line_item_min_quantity: z.number().nullish(),
    apply_to_quantity: z.number().nullish(),
    buy_rules_min_quantity: z.number().nullish(),
    target_rules: z.array(ruleSchema),
    buy_rules: z.array(ruleSchema),
  }),
})

const termsSchema = z.object({
  combine: z.boolean(),
  promotions: z.array(promotionSchema),
  /** What each code took off when it was counted as used. Orders from before this was noted lack it */
  uses: z.record(z.string(), z.number()).optional(),
})

export type TermPromotion = z.infer<typeof promotionSchema>
export type Terms = z.infer<typeof termsSchema>

export const parseTerms = (value: unknown): Terms => termsSchema.parse(value)

/** What the codes of an order are called, without the discounts by quantity */
export const codesOf = (terms: Terms): string[] => terms.promotions.map((p) => p.code).filter((code) => !isTierCode(code))

/** Who ordered, and from where, was settled when the order was placed. Only what is in the order can still change */
const SETTLED = /^(customer|region|sales_channel|shipping_address|currency|email)/

interface RuleRow {
  attribute?: string | null
  operator?: string | null
  values?: { value?: string | null }[] | null
}

/** The parts of a promotion Medusa works a discount out from */
export interface PromotionRow {
  id: string
  code?: string | null
  type?: string | null
  is_automatic?: boolean | null
  status?: string | null
  metadata?: Record<string, unknown> | null
  created_at?: string | Date | null
  deleted_at?: string | Date | null
  rules?: RuleRow[] | null
  application_method?: Record<string, unknown> & { target_rules?: RuleRow[] | null; buy_rules?: RuleRow[] | null } | null
}

const rulesOf = (rows: RuleRow[] | null | undefined) =>
  (rows ?? []).map((r) => ({
    attribute: r.attribute ?? "", operator: r.operator ?? "", values: (r.values ?? []).map((v) => ({ value: v.value })),
  }))

const numberOf = (value: unknown): number | null => (value === null || value === undefined ? null : Number(value))

/**
 * Limits of use, last days and budgets are left out on purpose: this order has already used the code, so it keeps it
 * and is not counted again.
 */
export function termOf(row: PromotionRow): TermPromotion | null {
  const method = row.application_method
  if (!method || !row.code) return null
  return promotionSchema.parse({
    id: row.id, code: row.code, type: row.type, is_automatic: row.is_automatic === true,
    rules: rulesOf(row.rules).filter((r) => !SETTLED.test(r.attribute)),
    application_method: {
      type: method.type, target_type: method.target_type, allocation: method.allocation, value: Number(method.value),
      currency_code: method.currency_code, max_quantity: numberOf(method.max_quantity),
      line_item_min_quantity: numberOf(method.line_item_min_quantity), apply_to_quantity: numberOf(method.apply_to_quantity),
      buy_rules_min_quantity: numberOf(method.buy_rules_min_quantity),
      target_rules: rulesOf(method.target_rules), buy_rules: rulesOf(method.buy_rules),
    },
  })
}

/**
 * The rows by quantity that held at a moment. Saving the setting used to write off the old rows and make new ones, so
 * the database still knows what older orders were promised. An order from before the first row was promised nothing. Only
 * when it does carry a tier of another day (a draft that was placed later) are today's rows taken.
 */
export function tiersAt(rows: PromotionRow[], at: Date, carried: string[]): PromotionRow[] {
  const held = rows.filter((r) => r.created_at && new Date(r.created_at) <= at && (!r.deleted_at || new Date(r.deleted_at) > at))
  const day = carried.every((code) => held.some((r) => r.code === code)) ? held : rows.filter((r) => !r.deleted_at)
  return day.filter((r) => r.status === "active")
}

/** One row per code: the very promotion the order points at, else the one of that day, else the latest */
export function codeRow(rows: PromotionRow[], code: string, linked: Set<string>, at: Date): PromotionRow | null {
  const same = rows.filter((r) => r.code === code)
  const time = (d: PromotionRow["created_at"]) => (d ? new Date(d).getTime() : 0)
  const latest = [...same].sort((a, b) => time(b.created_at) - time(a.created_at))
  return same.find((r) => linked.has(r.id))
    ?? latest.find((r) => time(r.created_at) <= at.getTime() && (!r.deleted_at || time(r.deleted_at) > at.getTime()))
    ?? latest[0] ?? null
}
