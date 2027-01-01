import { isDeepStrictEqual } from "node:util"
import type { Refused } from "../refusal"

interface Line {
  variant_id?: string | null
  /** Medusa's own number type after a query, a plain number in a request */
  quantity?: unknown
  metadata?: Record<string, unknown> | null
}

const tooMany = (most: number): Refused => ({
  code: "too_many_of_one",
  message: `Mỗi món trong giỏ đặt được tối đa ${most}. Hãy giảm số lượng rồi thử lại.`,
  values: { most },
})

/** Why none of these lines may be that large, or null */
export const quantityRefusal = (lines: Pick<Line, "quantity">[], most: number): Refused | null =>
  lines.some((l) => Number(l.quantity ?? 0) > most) ? tooMany(most) : null

/** What a line would hold once these are added: Medusa puts the same variant with the same design into one line */
export function afterAdding(existing: Line[], added: Line[]): Line[] {
  const lines = existing.map((l) => ({ ...l, quantity: Number(l.quantity ?? 0) }))
  for (const item of added) {
    const quantity = Number(item.quantity ?? 1)
    const same = lines.find((l) => l.variant_id === item.variant_id && isDeepStrictEqual(l.metadata ?? {}, item.metadata ?? {}))
    if (same) same.quantity += quantity
    else lines.push({ ...item, quantity })
  }
  // A line that was too large before is not the fault of what is added now; placing the order refuses it
  return lines.filter((l) => added.some((a) => a.variant_id === l.variant_id))
}
