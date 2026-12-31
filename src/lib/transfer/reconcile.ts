import type { MedusaContainer } from "@medusajs/framework/types"
import { ledger, loadSettings, shopSettings } from "./deps"
import { DAY_MS, fromApi, type Incoming } from "./incoming"
import { SepayApiError, transactionsSince } from "./sepay-api"
import { settleLater } from "./settle"

/** Kept apart from the payment settings, so a run never overwrites what an admin is saving */
export const SYNC_STATE = "payments-sync"
const MAX_LOOK_BACK_MS = 30 * DAY_MS
const MAX_IN_A_ROW = 5
const reason = (e: unknown) => (e instanceof Error ? e.message : String(e))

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
  const logger = container.resolve("logger")
  const account = { number: settings.account_number, virtual: settings.virtual_account }
  let [checked, added, inARow] = [0, 0, 0]
  let newest = 0
  let firstLost: Date | null = null
  /** Goes on from here next time: never past now, and never past a transaction that could not be stored */
  const upTo = (at: number | null): string | null => {
    if (at === null) return lastOk
    return new Date(Math.min(at, started.getTime(), firstLost?.getTime() ?? Infinity)).toISOString()
  }
  try {
    for await (const rows of transactionsSince(apiToken, lookBackFrom(lastOk))) {
      for (const row of rows) {
        const incoming = fromApi(row)
        if (!incoming) {
          logger.error("SePay reconciliation: a transaction could not be read and was skipped")
          continue
        }
        checked += 1
        try {
          if (await take(container, incoming, account)) added += 1
          inARow = 0
        } catch (e) {
          logger.error(`SePay reconciliation: transaction ${incoming.source_id} not stored: ${reason(e)}`)
          if (!firstLost || incoming.happened_at < firstLost) firstLost = incoming.happened_at
          // One bad row is passed over; when nothing can be stored the database is what is wrong
          if (++inARow >= MAX_IN_A_ROW) throw e
        }
        newest = Math.max(newest, incoming.happened_at.getTime())
      }
    }
  } catch (e) {
    const message = e instanceof SepayApiError ? e.message : "Đối soát bị lỗi giữa chừng. Hãy thử lại."
    logger.error(`SePay reconciliation: ${reason(e)}`)
    // What was read stays recorded; the next run goes on from the last transaction seen
    await store.save(SYNC_STATE, { ok_at: upTo(newest > 0 ? newest : null), tried_at: started.toISOString(), error: message })
    return { ok: false, message }
  }
  const error = firstLost ? "Có giao dịch SePay báo mà chưa lưu được. Hệ thống sẽ thử lại, hãy so với sao kê ngân hàng." : null
  await store.save(SYNC_STATE, { ok_at: upTo(started.getTime()), tried_at: started.toISOString(), error })
  return error ? { ok: false, message: error } : { ok: true, checked, added }
}

/** The token sees every account of the company: money of other accounts is only noted when it names an order */
async function take(container: MedusaContainer, incoming: Incoming, account: { number: string; virtual: string }): Promise<boolean> {
  if (incoming.direction === "out") return false
  const { transaction, known } = await ledger(container).record(incoming, account, { onlyOwn: true })
  if (!transaction || known) return false
  if (transaction.status === "matched" && transaction.order_id) void settleLater(container, transaction.order_id)
  return true
}
