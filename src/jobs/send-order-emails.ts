import type { MedusaContainer } from "@medusajs/framework/types"
import { emailLog } from "../lib/emails/deps"
import { sweepOrders } from "../lib/emails/notice"
import { flushEmails } from "../lib/emails/send"
import { isUnmigrated, migrated, sayUnmigrated } from "../lib/emails/unmigrated"

/** Looking through the changed orders costs more than asking for what is due, so it is done less often */
const SWEEP_EVERY_MINUTES = 5

/** Sends what a broken connection, a restart or a lost event left behind */
export default async function sendOrderEmails(container: MedusaContainer): Promise<void> {
  const logger = container.resolve("logger")
  try {
    const lost = await emailLog(container).giveUpLost()
    if (lost > 0) logger.warn(`${lost} emails were being sent when their server stopped. An admin has to look at them`)
    if (new Date().getMinutes() % SWEEP_EVERY_MINUTES === 0) await sweepOrders(container)
    await flushEmails(container)
    migrated()
  } catch (e) {
    if (isUnmigrated(e)) return sayUnmigrated()
    logger.error(`Email job failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

export const config = { name: "send-order-emails", schedule: "* * * * *" }
