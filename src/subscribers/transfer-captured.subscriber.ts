import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ledger } from "../lib/transfer/deps"
import { settleLater } from "../lib/transfer/settle"

/** An admin may capture or refund in Medusa's own page: that opens printing, or leaves money to give back */
export default async function transferCaptured({ event, container }: SubscriberArgs<{ id: string }>) {
  const { data } = await container.resolve("query").graph({
    entity: "payment", fields: ["id", "payment_collection.order.id"], filters: { id: event.data.id },
  })
  const order = (data[0] as unknown as { payment_collection?: { order?: { id: string } | null } | null } | undefined)?.payment_collection?.order
  if (!order) return
  const [payment] = await ledger(container).listTransferPayments({ order_id: order.id }, { take: 1 })
  if (payment) await settleLater(container, order.id)
}

export const config: SubscriberConfig = {
  event: ["payment.captured", "payment.refunded"], context: { subscriberId: "transfer-captured" },
}
