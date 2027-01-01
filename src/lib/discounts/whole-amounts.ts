/** The dong has no smaller unit: a discount of 33.333,33 cannot be shown, charged or transferred */
export function hasNoDecimals(currency: unknown): boolean {
  if (typeof currency !== "string" || !/^[a-z]{3}$/i.test(currency)) return false
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits === 0
}

interface Action {
  action: string
  code?: string
  amount?: unknown
  item_id?: string
  shipping_method_id?: string
  is_tax_inclusive?: boolean
}

interface Line {
  id?: string
  subtotal?: unknown
  original_total?: unknown
}

const ADDS = ["addItemAdjustment", "addShippingMethodAdjustment"]
const targetOf = (a: Action): string => a.item_id ?? a.shipping_method_id ?? ""

/**
 * Whole amounts for what Medusa worked out. Each code takes off its own total, rounded once, and that is divided over
 * the lines again: rounding every line by itself would make "50.000 off" come out as 49.999 or 50.001. A line never
 * gets more off than it costs, also when several codes were rounded up on it.
 */
export function wholeAmounts<A extends object>(actions: A[], context: { items?: unknown; shipping_methods?: unknown }): Map<A, number> {
  const lines = [context.items, context.shipping_methods].flatMap((l) => (Array.isArray(l) ? (l as Line[]) : []))
  const lineOf = new Map(lines.map((l) => [l.id ?? "", l]))
  const taken = new Map<string, number>()
  const roomOf = (a: Action): number => {
    const line = lineOf.get(targetOf(a))
    const price = Number((a.is_tax_inclusive ? line?.original_total : undefined) ?? line?.subtotal ?? NaN)
    return Number.isFinite(price) ? Math.max(0, Math.round(price) - (taken.get(targetOf(a)) ?? 0)) : Infinity
  }

  const groups = new Map<string, A[]>()
  for (const action of actions) {
    const a = action as Action
    if (!ADDS.includes(a.action)) continue
    const key = `${a.action} ${a.code ?? ""}`
    groups.set(key, [...(groups.get(key) ?? []), action])
  }

  const whole = new Map<A, number>()
  for (const group of groups.values()) {
    const exact = (action: A) => Number((action as Action).amount ?? 0)
    let left = Math.round(group.reduce((n, a) => n + exact(a), 0))
    const give = (action: A, n: number) => {
      const a = action as Action
      const given = Math.min(n, left, roomOf(a))
      whole.set(action, (whole.get(action) ?? 0) + given)
      taken.set(targetOf(a), (taken.get(targetOf(a)) ?? 0) + given)
      left -= given
    }
    for (const action of group) give(action, Math.floor(exact(action)))
    // The few dong that are over go to the lines that lost most, then to any line with room
    const byLoss = [...group].sort((a, b) => (exact(b) % 1) - (exact(a) % 1))
    for (const action of byLoss) if (left > 0) give(action, 1)
    for (const action of byLoss) if (left > 0) give(action, left)
  }
  return whole
}
