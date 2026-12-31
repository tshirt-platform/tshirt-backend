import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ledger } from "../lib/transfer/deps"
import { settle } from "../lib/transfer/settle"

/** An admin may capture an order in Medusa's own page. That says the money is there, so printing may start */
export default async function transferCaptured({ event, container }: SubscriberArgs<{ id: string }>) {
  const { data } = await container.resolve("query").graph({
    entity: "payment", fields: ["id", "payment_collection.order.id"], filters: { id: event.data.id },
  })
  const order = (data[0] as unknown as { payment_collection?: { order?: { id: string } | null } | null } | undefined)?.payment_collection?.order
  if (!order) return
  const [waiting] = await ledger(container).listTransferPayments({ order_id: order.id, released_at: null }, { take: 1 })
  if (!waiting) return
  await settle(container, order.id).catch((e: unknown) => {
    container.resolve("logger").error(`Capture of order ${order.id} not noted: ${e instanceof Error ? e.message : String(e)}`)
  })
}

export const config: SubscriberConfig = { event: "payment.captured", context: { subscriberId: "transfer-captured" } }
