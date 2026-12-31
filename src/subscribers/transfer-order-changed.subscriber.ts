import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ledger } from "../lib/transfer/deps"
import { settleLater } from "../lib/transfer/settle"

/** An order that was cancelled, edited or partly returned costs something else, so its money is looked at again */
export default async function transferOrderChanged({ event, container }: SubscriberArgs<{ id?: string; order_id?: string }>) {
  const orderId = event.data.order_id ?? event.data.id
  if (!orderId) return
  const [payment] = await ledger(container).listTransferPayments({ order_id: orderId }, { take: 1 })
  if (payment) await settleLater(container, orderId)
}

export const config: SubscriberConfig = {
  event: ["order.canceled", "order-edit.confirmed", "order.return_received", "order.claim_created", "order.exchange_created"],
  context: { subscriberId: "transfer-order-changed" },
}
