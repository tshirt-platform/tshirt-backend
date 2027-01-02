import { parseGroupMember } from "@tshirt-platform/shared"

/** What the shop asks on top of the price of a product, per piece */
export interface Fees {
  second_side_fee: number
  name_fee: number
}

type Metadata = Record<string, unknown> | null | undefined

/** What the design on a line adds to the price of one piece. Worked out from the design itself, never sent by a browser */
export function feeOf(metadata: Metadata, fees: Fees): number {
  const sides = Array.isArray(metadata?.designs) ? metadata.designs.length : 0
  const group = parseGroupMember(metadata?.group)
  const named = group !== null && (group.print_name !== null || group.print_number !== null)
  return Math.max(0, sides - 1) * fees.second_side_fee + (named ? fees.name_fee : 0)
}

export interface PricedLine {
  id: string
  unit_price?: unknown
  is_custom_price?: boolean | null
  metadata?: Metadata
}

export interface LinePrice {
  id: string
  unit_price: number
  is_custom_price: boolean
}

/** A line whose price is ours to set: it has a fee now, or had one before */
export const concerns = (line: PricedLine, fees: Fees): boolean => line.is_custom_price === true || feeOf(line.metadata, fees) > 0

/**
 * The lines whose price is not what it should be. Medusa keeps a price marked as custom when it works the others out
 * again, so the mark is there exactly as long as there is a fee. `base` is null for a product without a price.
 */
export function wrongPrices(lines: PricedLine[], base: (line: PricedLine) => number | null, fees: Fees): LinePrice[] {
  return lines.flatMap((line) => {
    if (!concerns(line, fees)) return []
    const price = base(line)
    if (price === null) return []
    const fee = feeOf(line.metadata, fees)
    const wanted = { id: line.id, unit_price: price + fee, is_custom_price: fee > 0 }
    const same = Number(line.unit_price ?? 0) === wanted.unit_price && (line.is_custom_price === true) === wanted.is_custom_price
    return same ? [] : [wanted]
  })
}
