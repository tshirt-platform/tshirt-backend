import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { orderChanged } from "../lib/emails/notice"

/** Changes made in Medusa itself. Those of prints and money report from where they happen */
export default async function orderEmails({ event, container }: SubscriberArgs<{ id: string }>) {
  await orderChanged(container, event.data.id)
}

export const config: SubscriberConfig = { event: ["order.placed", "order.canceled"], context: { subscriberId: "order-emails" } }
