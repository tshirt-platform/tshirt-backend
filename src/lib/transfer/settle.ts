import { Modules } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { capturePaymentWorkflow, createPaymentSessionsWorkflow } from "@medusajs/medusa/core-flows"
import { planCaptures } from "./captures"
import { orderChanged } from "../emails/notice"
import { ledger } from "./deps"
import type { OrderMoney } from "./order-payment"
import { checkPayment, loadPayment } from "./payment"
import { PROVIDER_ID } from "./plans"

const CAPTURE_LOCK = 7_340_188_202
/** Medusa writes a capture and then the order's transaction. Younger than this, it may still be busy with it */
const WRITING_MS = 60_000
let queue: Promise<unknown> = Promise.resolve()

/**
 * Brings an order in line with its ledger: opens printing, and captures in Medusa what has been received, so
 * its order page and reports show the money.
 *
 * The amount is worked out from the ledger each time and never added up here, so running this twice, or
 * again after a crash, changes nothing. Medusa writes the amount of a capture on every capture it has not
 * recorded yet, so two at once would mix theirs up: they go one by one, in this process and across servers.
 */
export function settle(container: MedusaContainer, orderId: string): Promise<void> {
  const next = queue.then(() => bringInLine(container, orderId))
  queue = next.catch(() => undefined)
  // Money may have opened printing even when Medusa's side failed. Nothing here waits for a mail server
  void queue.then(() => orderChanged(container, orderId))
  return next
}

async function bringInLine(container: MedusaContainer, orderId: string): Promise<void> {
  const db = container.resolve("__pg_connection__")
  await db.transaction(async (trx) => {
    await trx.raw("set local lock_timeout = '20s'")
    await trx.raw("select pg_advisory_xact_lock(?)", [CAPTURE_LOCK])

    const found = await loadPayment(container, orderId)
    if (!found) return
    const { payment, money, state } = found
    // Printing does not wait for Medusa's side to succeed
    if (!money.canceled) await checkPayment(container, payment, money)

    const plan = money.canceled ? { payments: [], open: [], left: 0 } : planCaptures(money, state.received)
    let left = plan.left + [...plan.payments, ...plan.open].reduce((n, c) => n + Math.round(c.amount), 0)
    try {
      await writeTransactions(container, orderId, money)
      const capture = async (payment_id: string, amount: number) => {
        await capturePaymentWorkflow(container).run({ input: { payment_id, amount } })
        left -= Math.round(amount)
      }
      for (const { id, amount } of plan.payments) await capture(id, amount)
      for (const { id, amount } of plan.open) await capture(await addPayment(container, id, PROVIDER_ID[money.plan]), amount)
    } finally {
      await ledger(container).settled(payment.id, { received: state.received, owed: state.to_return, unrecorded: left })
    }
  })
}

/** A server that stopped between a capture and its transaction left Medusa's order page without the money */
async function writeTransactions(container: MedusaContainer, orderId: string, money: OrderMoney): Promise<void> {
  if (money.captures.length === 0) return
  const orders = container.resolve(Modules.ORDER)
  const written = await orders.listOrderTransactions({ order_id: orderId, reference: "capture" }, { select: ["id", "reference_id"], take: 1000 })
  const known = new Set(written.map((t) => t.reference_id))
  const missing = money.captures.filter((c) => !known.has(c.id))
  if (missing.length === 0) return
  if (missing.some((c) => c.at && Date.now() - c.at.getTime() < WRITING_MS)) throw new Error("another capture of this order is still being written")
  await orders.addOrderTransactions(missing.map((c) => ({
    order_id: orderId, amount: c.amount, currency_code: "vnd", reference: "capture", reference_id: c.id,
  })))
}

/** Medusa cancels the payment of an order that is edited and leaves an empty collection for what is to be paid */
async function addPayment(container: MedusaContainer, collectionId: string, providerId: string): Promise<string> {
  const { result: session } = await createPaymentSessionsWorkflow(container).run({
    input: { payment_collection_id: collectionId, provider_id: providerId },
  })
  const payment = await container.resolve(Modules.PAYMENT).authorizePaymentSession(session.id, {})
  if (!payment) throw new Error(`no payment on collection ${collectionId}`)
  return payment.id
}

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** For callers that have already answered: a failure is logged, and the job every quarter of an hour tries again */
export async function settleLater(container: MedusaContainer, orderId: string): Promise<void> {
  await settle(container, orderId).catch((e: unknown) => {
    container.resolve("logger").error(`Transfer for order ${orderId} not captured yet: ${reason(e)}`)
  })
}

/** Orders with money that Medusa does not show yet, and those changed lately in case the event about it was lost */
export async function settleAll(container: MedusaContainer): Promise<void> {
  const service = ledger(container)
  const open = await service.listTransferPayments({ unsettled: true }, { take: 500, order: { updated_at: "ASC" } })
  const changed = await changedOrders(container, new Date(Date.now() - 6 * 3600_000))
  const known = changed.length === 0 ? [] : await service.listTransferPayments({ order_id: changed }, { select: ["id", "order_id"], take: changed.length })
  for (const id of new Set([...open, ...known].map((p) => p.order_id))) await settleLater(container, id)
}

async function changedOrders(container: MedusaContainer, since: Date): Promise<string[]> {
  const query = container.resolve("query")
  const filters = { updated_at: { $gte: since.toISOString() } } as never
  const pagination = { skip: 0, take: 1000, order: { updated_at: "DESC" } }
  const [orders, collections] = await Promise.all([
    query.graph({ entity: "order", fields: ["id"], filters, pagination }),
    query.graph({ entity: "payment_collection", fields: ["id", "order.id"], filters, pagination }),
  ])
  const ofCollections = (collections.data as unknown as { order?: { id?: string } | null }[]).flatMap((c) => c.order?.id ?? [])
  return [...new Set([...orders.data.map((o) => o.id), ...ofCollections])]
}
