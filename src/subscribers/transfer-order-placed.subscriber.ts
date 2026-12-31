import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { loadPayment } from "../lib/transfer/payment"

/** Gives an order paid by transfer its code. When this event is lost, the payment page makes the code itself */
export default async function transferOrderPlaced({ event, container }: SubscriberArgs<{ id: string }>) {
  try {
    await loadPayment(container, event.data.id)
  } catch (e) {
    container.resolve("logger").error(`No payment code yet for order ${event.data.id}: ${e instanceof Error ? e.message : String(e)}`)
  }
}

export const config: SubscriberConfig = { event: "order.placed", context: { subscriberId: "transfer-order-placed" } }
