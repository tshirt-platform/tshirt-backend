import type { Adjustment } from "./compute"

/** What Medusa's preview says of a line, and of the order as it is */
export interface EditedLine {
  id: string
  product_id?: string | null
  quantity?: unknown
  subtotal?: unknown
  original_total?: unknown
  detail?: { return_requested_quantity?: unknown; return_received_quantity?: unknown; return_dismissed_quantity?: unknown } | null
  adjustments?: HeldAdjustment[] | null
  [key: string]: unknown
}

export interface HeldAdjustment {
  code?: string | null
  amount?: unknown
  promotion_id?: string | null
  is_tax_inclusive?: boolean | null
}

const num = (value: unknown): number => Number(value ?? 0)

/** Pieces that were ordered, those Medusa still counts in the total, and those that stay with the customer */
export function piecesOf(line: EditedLine): { ordered: number; counted: number; kept: number } {
  const ordered = num(line.quantity)
  const counted = Math.max(0, ordered - num(line.detail?.return_received_quantity) - num(line.detail?.return_dismissed_quantity))
  return { ordered, counted, kept: Math.max(0, counted - num(line.detail?.return_requested_quantity)) }
}

export const keptPieces = (lines: EditedLine[]): number => lines.reduce((n, l) => n + piecesOf(l).kept, 0)

/** The lines as discounts are worked out on them: only what stays, without the discounts they carry now */
export function keptLines(lines: EditedLine[]): EditedLine[] {
  return lines.flatMap((line) => {
    const { counted, kept } = piecesOf(line)
    if (kept === 0) return []
    const share = kept / counted
    return [{ ...line, quantity: kept, subtotal: num(line.subtotal) * share, original_total: num(line.original_total) * share, adjustments: undefined }]
  })
}

const plain = ({ code, amount, promotion_id, is_tax_inclusive }: HeldAdjustment): HeldAdjustment =>
  ({ code, amount: num(amount), promotion_id, is_tax_inclusive: is_tax_inclusive ?? false })

/**
 * What to write on each line. Medusa spreads the discount of a line over all its pieces and drops the share of those
 * that came back. So on a line with returns the discount is stated per piece, in whole dong (rounded for the
 * customer), and a line that goes back completely keeps the discount it was sold with.
 */
export function lineAdjustments(
  lines: EditedLine[], before: EditedLine[], actions: Adjustment[], idOf: (code: string) => string | undefined
): Map<string, HeldAdjustment[]> {
  return new Map(lines.map((line) => {
    const { ordered, counted, kept } = piecesOf(line)
    if (kept === 0) return [line.id, ordered === 0 ? [] : (before.find((b) => b.id === line.id)?.adjustments ?? []).map(plain)]
    let room = Math.floor(num(line.original_total) / counted)
    const own = actions.filter((a) => a.action === "addItemAdjustment" && a.item_id === line.id && a.code)
    return [line.id, own.map((a) => {
      const made = { code: a.code, promotion_id: idOf(a.code ?? ""), is_tax_inclusive: (a as HeldAdjustment).is_tax_inclusive ?? false }
      if (kept === ordered) return { ...made, amount: num(a.amount) }
      const each = Math.min(room, Math.ceil(num(a.amount) / kept))
      room -= each
      return { ...made, amount: each * ordered }
    })]
  }))
}

const key = (rows: HeldAdjustment[] | null | undefined): string =>
  (rows ?? []).filter((r) => num(r.amount) > 0).map((r) => `${r.code}:${num(r.amount).toFixed(2)}`).sort().join("|")

/** Whether the lines already carry exactly these */
export const sameAdjustments = (lines: EditedLine[], wanted: Map<string, HeldAdjustment[]>): boolean =>
  lines.every((line) => piecesOf(line).ordered === 0 || key(line.adjustments) === key(wanted.get(line.id)))
