import { countGoods } from "./minimum"
import { COUNT, countItems, isTierCode } from "./tiers"

export interface Adjustment {
  action: string
  code?: string
  amount?: unknown
  item_id?: string
  shipping_method_id?: string
}

interface ContextLine {
  id: string
  subtotal?: unknown
  original_total?: unknown
  adjustments?: unknown
}

export interface DiscountContext {
  items?: ContextLine[]
  [key: string]: unknown
}

const isAdd = (a: Adjustment) => a.action.startsWith("add")
export const sumOff = (actions: object[]): number =>
  (actions as Adjustment[]).filter(isAdd).reduce((n, a) => n + Number(a.amount ?? 0), 0)

/** The lines at the price the discount by quantity leaves, which is what a code then works on */
function reduced(items: ContextLine[], tier: Adjustment[]): ContextLine[] {
  const off = new Map(tier.map((a) => [a.item_id, Number(a.amount ?? 0)]))
  return items.map((line) => {
    const amount = off.get(line.id)
    const subtotal = Number(line.subtotal ?? 0)
    if (!amount || subtotal <= 0) return line
    const left = Math.max(0, 1 - amount / subtotal)
    return { ...line, subtotal: subtotal - amount, original_total: Number(line.original_total ?? subtotal) * left }
  })
}

/**
 * Medusa applies the promotion with the largest number first, be it dong or percent, so a code would come before or
 * after the discount by quantity depending on its size. Here the discount by quantity is always worked out first and
 * everything else on what it leaves. When the shop does not combine them, the one that takes more off counts.
 * `atLeast` is a number of pieces an order already earned its discount with.
 */
export async function withTierFirst<A extends object>(
  codes: string[], context: DiscountContext, combine: () => Promise<boolean>,
  compute: (codes: string[], context: DiscountContext) => Promise<A[]>, atLeast = 0
): Promise<A[]> {
  const items = context.items ?? []
  // By the prices before any discount, so that no discount can take the next one away
  context = { ...countGoods(items), ...context }
  const bare = items.map((line) => ({ ...line, adjustments: undefined }))
  const pieces = Math.max(countItems(items)[COUNT], atLeast)
  const tier = (await compute([], { ...context, shipping_methods: [], items: bare, [COUNT]: pieces }))
    .filter((a) => isAdd(a as Adjustment) && isTierCode((a as Adjustment).code))

  const others = codes.filter((code) => !isTierCode(code))
  // A count of zero keeps the discounts by quantity out of this round
  const rest = (over: ContextLine[]) => compute(others, { ...context, items: over, [COUNT]: 0 })
  if (tier.length === 0 || (await combine())) return [...tier, ...(await rest(reduced(items, tier as Adjustment[])))]

  const alone = await rest(items)
  if (sumOff(alone) > sumOff(tier)) return alone
  return [...tier, ...alone.filter((a) => !isAdd(a as Adjustment))]
}
