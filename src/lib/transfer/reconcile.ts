import type { MedusaContainer } from "@medusajs/framework/types"
import { ledger, loadSettings, shopSettings } from "./deps"
import { DAY_MS, fromApi, type Incoming } from "./incoming"
import { SepayApiError, transactionsSince } from "./sepay-api"
import { settleLater } from "./settle"

/** Kept apart from the payment settings, so a run never overwrites what an admin is saving */
export const SYNC_STATE = "payments-sync"
const MAX_LOOK_BACK_MS = 30 * DAY_MS

export type SyncResult = { ok: true; checked: number; added: number } | { ok: false; message: string }

let running: Promise<SyncResult> | null = null

/** Fetches what webhooks may have missed. A second call while one runs waits for the same answer */
export function reconcile(container: MedusaContainer): Promise<SyncResult> {
  running ??= run(container).finally(() => { running = null })
  return running
}

/** A day's overlap, and further back after a long time without a successful run */
export function lookBackFrom(lastOk: string | null, now = Date.now()): Date {
  const last = lastOk ? Date.parse(lastOk) : NaN
  const from = Number.isNaN(last) ? now - 3 * DAY_MS : last - DAY_MS
  return new Date(Math.max(from, now - MAX_LOOK_BACK_MS))
}

async function run(container: MedusaContainer): Promise<SyncResult> {
  const { settings, apiToken } = await loadSettings(container)
  if (!apiToken) return { ok: false, message: "Chưa có API Token nên chưa đối soát được." }

  const store = shopSettings(container)
  const before = (await store.describe(SYNC_STATE))?.value ?? {}
  const lastOk = typeof before.ok_at === "string" ? before.ok_at : null
  const started = new Date()
  const account = { number: settings.account_number, virtual: settings.virtual_account }
  let [checked, added] = [0, 0]
  let newest = 0
  try {
    for await (const rows of transactionsSince(apiToken, lookBackFrom(lastOk))) {
      for (const row of rows) {
        const incoming = fromApi(row)
        if (!incoming) {
          container.resolve("logger").error("SePay reconciliation: a transaction could not be read and was skipped")
          continue
        }
        checked += 1
        newest = Math.max(newest, incoming.happened_at.getTime())
        if (await take(container, incoming, account)) added += 1
      }
    }
  } catch (e) {
    const message = e instanceof SepayApiError ? e.message : "Đối soát bị lỗi giữa chừng. Hãy thử lại."
    container.resolve("logger").error(`SePay reconciliation: ${e instanceof Error ? e.message : String(e)}`)
    // What was read stays recorded; the next run goes on from the last transaction seen
    const okAt = newest > 0 ? new Date(newest).toISOString() : lastOk
    await store.save(SYNC_STATE, { ok_at: okAt, tried_at: started.toISOString(), error: message })
    return { ok: false, message }
  }
  await store.save(SYNC_STATE, { ok_at: started.toISOString(), tried_at: started.toISOString(), error: null })
  return { ok: true, checked, added }
}

/** The token sees every account of the company: money of other accounts is only noted when it names an order */
async function take(container: MedusaContainer, incoming: Incoming, account: { number: string; virtual: string }): Promise<boolean> {
  if (incoming.direction === "out") return false
  const { transaction, known } = await ledger(container).record(incoming, account, { onlyOwn: true })
  if (!transaction || known) return false
  if (transaction.status === "matched" && transaction.order_id) settleLater(container, transaction.order_id)
  return true
}
