import type { CreatePromotionDTO } from "@medusajs/framework/types"

/** "From 10 pieces: 10% off" */
export interface QuantityTier {
  from: number
  percent: number
}

export interface QuantityTiers {
  enabled: boolean
  /** Codes count on top of it; otherwise only the one that takes more off */
  combine: boolean
  /** Ordered by `from` */
  tiers: QuantityTier[]
}

/** What the rules of these promotions look at. The server counts it; nothing a browser sends ends up here */
export const COUNT = "total_pieces"
/** How the database finds these promotions. A code made by hand could look like this too, but is not automatic */
export const TIER_CODES = "GIAM-TU-%-AO"
const CODE = /^GIAM-TU-(\d+)-AO$/

/** The store reads the number back out of it (tshirt-store, lib/discounts/view.ts) */
export const tierCode = (from: number): string => `GIAM-TU-${from}-AO`
export const isTierCode = (code: string | null | undefined): boolean => CODE.test(code ?? "")

/** The number of pieces a discount by quantity starts at; null for every other code */
export function tierFrom(code: string | null | undefined): number | null {
  const from = CODE.exec(code ?? "")?.[1]
  return from ? Number(from) : null
}

/** Added to what Medusa's rules can see of a cart or an order */
export function countItems(items: unknown): Record<string, number> {
  const lines = Array.isArray(items) ? (items as { quantity?: unknown }[]) : []
  const count = lines.reduce((n, line) => n + Number(line?.quantity ?? 0), 0)
  return { [COUNT]: Number.isFinite(count) ? count : 0 }
}

/**
 * One automatic promotion per row. Each ends where the next begins, so exactly one of them holds for a number of
 * pieces and Medusa never adds two up.
 */
export function tierPromotions({ enabled, combine, tiers }: QuantityTiers): CreatePromotionDTO[] {
  const sorted = [...tiers].sort((a, b) => a.from - b.from)
  return sorted.map(({ from, percent }, i) => {
    const next = sorted[i + 1]
    return {
      code: tierCode(from),
      type: "standard",
      status: enabled ? "active" : "inactive",
      is_automatic: true,
      metadata: { combine },
      rules: [
        { attribute: COUNT, operator: "gte", values: [String(from)] },
        ...(next ? [{ attribute: COUNT, operator: "lt" as const, values: [String(next.from)] }] : []),
      ],
      application_method: { type: "percentage", target_type: "order", allocation: "across", value: percent },
    } as CreatePromotionDTO
  })
}

interface StoredPromotion {
  id?: string
  code?: string | null
  rules?: { id: string; operator?: string | null; values?: { value?: string | null }[] | null }[] | null
  status?: string | null
  metadata?: Record<string, unknown> | null
  application_method?: { value?: unknown } | null
}

const sortedRules = (rules: { operator?: string | null; values?: unknown }[] | null | undefined): string =>
  JSON.stringify((rules ?? []).map((r) => `${r.operator} ${[r.values].flat().map((v) => (v as { value?: string } | null)?.value ?? v)}`).sort())

/** Whether what is stored is already what is wanted, and if not, whether its rules differ too */
export function tierChange(stored: StoredPromotion, wanted: CreatePromotionDTO): { rules: boolean } | null {
  const rules = sortedRules(stored.rules) !== sortedRules(wanted.rules)
  const same = stored.status === wanted.status && stored.metadata?.combine === wanted.metadata?.combine
    && Number(stored.application_method?.value) === Number(wanted.application_method.value)
  return same && !rules ? null : { rules }
}

export function tiersFrom(promotions: StoredPromotion[]): QuantityTiers {
  const tiers = promotions.flatMap((p) => {
    const from = tierFrom(p.code)
    const percent = Number(p.application_method?.value ?? 0)
    return from && percent > 0 ? [{ from, percent }] : []
  })
  return {
    enabled: promotions.some((p) => p.status === "active"),
    combine: !promotions.some((p) => p.metadata?.combine === false),
    tiers: tiers.sort((a, b) => a.from - b.from),
  }
}
