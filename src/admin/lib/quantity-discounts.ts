import type { QuantityTiers } from "../../lib/discounts/tiers"
import { call, json } from "./api"

export type { QuantityTiers }

/** A row while it is typed: an empty field is not a number yet */
export type DraftTier = { key: number; from: string; percent: string }
export type Draft = Omit<QuantityTiers, "tiers"> & { tiers: DraftTier[] }

const ADDRESS = "/admin/quantity-discounts"

export const toDraft = (s: QuantityTiers): Draft => ({
  ...s, tiers: s.tiers.map((t, i) => ({ key: i, from: String(t.from), percent: String(t.percent) })),
})

/** An empty field becomes 0, which the server refuses with a message that says what is allowed */
export const fromDraft = (d: Draft): QuantityTiers => ({
  ...d, tiers: d.tiers.map((t) => ({ from: Number(t.from), percent: Number(t.percent) })),
})

/** A first row, or one a step further than the last */
export function addedTier(tiers: DraftTier[]): DraftTier {
  const last = tiers[tiers.length - 1]
  return {
    key: Math.max(-1, ...tiers.map((t) => t.key)) + 1,
    from: last ? String(Number(last.from) * 2 || "") : "5",
    percent: last ? String(Math.min(90, Number(last.percent) + 5)) : "5",
  }
}

export async function fetchTiers(): Promise<QuantityTiers> {
  return (await call(ADDRESS)).json()
}

export async function saveTiers(settings: QuantityTiers): Promise<QuantityTiers> {
  return (await call(ADDRESS, json("POST", settings))).json()
}
