import { loadBrand } from "../shop-brand"
import { storeFromCors, storeUrlOf } from "./addresses"
import { emailLog, loadEmails, type Scope } from "./deps"
import { outdated } from "./due"
import { isKind, KIND_INFO, KINDS } from "./kinds"
import { loadSnapshot } from "./order"
import { PLACEHOLDERS } from "./placeholders"

const WEEK_MS = 7 * 24 * 3600_000
export const weekAgo = (now = Date.now()): Date => new Date(now - WEEK_MS)

/** Everything the settings page shows. The password is only there as how it ends */
export async function viewEmails(scope: Scope) {
  const [{ settings, hint, locked }, brand] = await Promise.all([loadEmails(scope), loadBrand(scope)])
  const [, failed] = await emailLog(scope).listAndCountOrderEmails({ state: "failed", created_at: { $gte: weekAgo() } }, { take: 1 })
  return {
    settings,
    password: hint,
    locked,
    failed,
    /** What an empty field stands for */
    fallback: { from_name: brand.name, shop_address: brand.contact.email, store_url: storeFromCors() ?? "" },
    store_url: storeUrlOf(settings) ?? "",
    kinds: KINDS.map((kind) => {
      const { label, when, to, subject, body, placeholders } = KIND_INFO[kind]
      return { kind, label, when, to, subject, body, placeholders: placeholders.map((name) => ({ name, label: PLACEHOLDERS[name].label })) }
    }),
  }
}
export type EmailSettingsView = Awaited<ReturnType<typeof viewEmails>>

export interface EmailLogRow {
  id: string
  order: { id: string; display_id: number | null }
  kind: string
  label: string
  state: "pending" | "sending" | "sent" | "failed" | "skipped"
  attempts: number
  error: string | null
  uncertain: boolean
  at: string
  next_try_at: string | null
  /** Why it no longer fits the order, for a warning before it is sent again all the same */
  outdated: string | null
}

export async function listEmails(scope: Scope, filter: object, page: { skip: number; take: number }): Promise<{ emails: EmailLogRow[]; count: number }> {
  const [rows, count] = await emailLog(scope).listAndCountOrderEmails(filter, { ...page, order: { created_at: "DESC", id: "DESC" } })
  const ids = [...new Set(rows.map((r) => r.order_id))]
  const { data } = ids.length === 0 ? { data: [] } : await scope.resolve("query").graph({ entity: "order", fields: ["id", "display_id"], filters: { id: ids } })
  const numbers = new Map(data.map((o) => [o.id, Number(o.display_id)]))
  // Only what can be sent again needs to be held against the order
  const asked = [...new Set(rows.filter((r) => r.state !== "pending" && r.state !== "sending").map((r) => r.order_id))]
  const orders = new Map(await Promise.all(asked.map(async (id) => [id, await loadSnapshot(scope, id)] as const)))
  const outdatedNow = (kind: string, id: string) => {
    const order = orders.get(id)
    return order && isKind(kind) ? outdated(kind, order) : null
  }
  return {
    count,
    emails: rows.map((r) => ({
      id: r.id, order: { id: r.order_id, display_id: numbers.get(r.order_id) ?? null }, kind: r.kind,
      label: Object.entries(KIND_INFO).find(([k]) => k === r.kind)?.[1].label ?? r.kind,
      state: r.state, attempts: r.attempts, error: r.error, uncertain: r.uncertain,
      at: new Date(r.state === "sent" && r.sent_at ? r.sent_at : r.updated_at).toISOString(),
      next_try_at: r.state === "pending" ? new Date(r.next_try_at).toISOString() : null,
      outdated: outdatedNow(r.kind, r.order_id),
    })),
  }
}
