import type { MedusaContainer } from "@medusajs/framework/types"
import { giveBackSoon } from "../discounts/give-back"
import { emailLog, loadEmails, type Scope } from "./deps"
import { dueEmails, remindUntil } from "./due"
import { loadSnapshot } from "./order"
import { flushEmails } from "./send"
import { isUnmigrated, sayUnmigrated } from "./unmigrated"

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e))

/**
 * Looks at an order as it is now and writes down the emails it should have by now. Every place that changes an
 * order only says "something changed" here, so none of them has to know which email that means, and saying it
 * twice changes nothing.
 */
export async function noteOrder(scope: Scope, orderId: string, loaded?: Awaited<ReturnType<typeof loadEmails>>): Promise<number> {
  const { settings, since } = loaded ?? (await loadEmails(scope))
  if (!settings.enabled) return 0
  const order = await loadSnapshot(scope, orderId)
  const due = order ? dueEmails(order, settings, since) : []
  return due.length > 0 ? emailLog(scope).note(orderId, due) : 0
}

/**
 * For callers in the middle of something more important: never throws, and never waits for a mail server. What
 * goes wrong here is found again by the job that looks through changed orders. A cancelled order also gives the use of
 * its code back here, whether emails are on or not.
 */
export async function orderChanged(scope: Scope, orderId: string): Promise<void> {
  // Not the container's logger: an error in here would end the whole server, as nobody waits for this promise
  const later = (e: unknown) => isUnmigrated(e) ? sayUnmigrated() : console.error(`[emails] Those of order ${orderId} are left to the next round: ${reason(e)}`)
  try {
    if ((await noteOrder(scope, orderId)) > 0) void flushEmails(scope).catch(later)
  } catch (e) {
    later(e)
  }
  await giveBackSoon(scope, orderId)
}

const CHANGED = `
  select order_id from print_job where updated_at >= ?
  union select id from "order" where updated_at >= ? or created_at >= ? or canceled_at >= ?
  union select order_id from transfer_payment where updated_at >= ? or (released_at is null and created_at >= ?)`

/** Finds emails whose event was lost, and reminders, which no event announces */
export async function sweepOrders(container: MedusaContainer, now = Date.now()): Promise<number> {
  const loaded = await loadEmails(container)
  const { settings, since } = loaded
  if (!settings.enabled || !since.all) return 0
  const from = new Date(Math.max(now - 24 * 3600_000, Date.parse(since.all)))
  const unpaid = new Date(now - remindUntil(settings))
  const { rows } = (await container.resolve("__pg_connection__").raw(CHANGED, [from, from, from, from, from, unpaid])) as { rows: { order_id: string }[] }
  let noted = 0
  for (const { order_id } of rows) {
    noted += await noteOrder(container, order_id, loaded).catch((e: unknown) => {
      container.resolve("logger").error(`Emails of order ${order_id} could not be worked out: ${reason(e)}`)
      return 0
    })
  }
  return noted
}
