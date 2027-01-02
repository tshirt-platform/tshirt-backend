/** What the rule for a smallest order looks at: the price of the goods before any discount, without delivery */
export const GOODS = "goods_total"
export const MOST_MINIMUM = 100_000_000

interface Rule {
  attribute?: string | null
  values?: { value?: string | null }[] | null
}

/** Added to what Medusa's rules can see of a cart or an order */
export function countGoods(items: unknown): Record<string, number> {
  const lines = Array.isArray(items) ? (items as { subtotal?: unknown }[]) : []
  const total = Math.round(lines.reduce((n, line) => n + Number(line?.subtotal ?? 0), 0))
  return { [GOODS]: Number.isFinite(total) ? total : 0 }
}

/** From how much a promotion counts; 0 when from any amount */
export function minimumOf(rules: Rule[] | null | undefined): number {
  const value = Number((rules ?? []).find((r) => r.attribute === GOODS)?.values?.[0]?.value ?? 0)
  return Number.isFinite(value) ? value : 0
}

/** What a customer still has to add before a code counts, or null */
export function belowMinimum(rules: Rule[] | null | undefined, items: unknown): { from: number; missing: number } | null {
  const from = minimumOf(rules)
  const missing = from - countGoods(items)[GOODS]
  return missing > 0 ? { from, missing } : null
}
