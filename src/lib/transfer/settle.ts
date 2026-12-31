import type { MedusaContainer } from "@medusajs/framework/types"
import { capturePaymentWorkflow } from "@medusajs/medusa/core-flows"
import { ledger } from "./deps"
import { loadPayment } from "./payment"

const CAPTURE_LOCK = 7_340_188_202
let queue: Promise<unknown> = Promise.resolve()

/**
 * Captures in Medusa what has been received, so its order page and reports show the money.
 *
 * The amount is worked out from the ledger each time and never added up here, so running this twice, or
 * again after a crash, changes nothing. Medusa writes the amount of a capture on every capture it has not
 * recorded yet, so two at once would mix theirs up: they go one by one, in this process and across servers.
 */
export function settle(container: MedusaContainer, orderId: string): Promise<void> {
  const next = queue.then(() => captureReceived(container, orderId))
  queue = next.catch(() => undefined)
  return next
}

async function captureReceived(container: MedusaContainer, orderId: string): Promise<void> {
  const db = container.resolve("__pg_connection__")
  await db.transaction(async (trx) => {
    await trx.raw("set local lock_timeout = '20s'")
    await trx.raw("select pg_advisory_xact_lock(?)", [CAPTURE_LOCK])

    const found = await loadPayment(container, orderId)
    if (!found) return
    const { payment, money, state } = found
    // An order may hold less than was sent: the rest is money to give back, which Medusa knows nothing of
    const missing = Math.min(state.received, money.payment.amount) - money.payment.captured
    const capturable = missing > 0 && !money.canceled && !money.payment.canceled
    if (capturable) {
      await capturePaymentWorkflow(container).run({ input: { payment_id: money.payment.id, amount: missing } })
    }
    await ledger(container).settled(payment.id, state.received, money.captured)
  })
}

/** For callers that have already answered: a failure is logged, and the job every quarter of an hour tries again */
export function settleLater(container: MedusaContainer, orderId: string): void {
  settle(container, orderId).catch((e: unknown) => {
    container.resolve("logger").error(`Transfer for order ${orderId} not captured yet: ${e instanceof Error ? e.message : String(e)}`)
  })
}

export async function settleAll(container: MedusaContainer): Promise<void> {
  const open = await ledger(container).listTransferPayments({ unsettled: true }, { take: 500, order: { updated_at: "ASC" } })
  for (const { order_id } of open) {
    await settle(container, order_id).catch((e: unknown) => {
      container.resolve("logger").error(`Transfer for order ${order_id} not captured: ${e instanceof Error ? e.message : String(e)}`)
    })
  }
}
