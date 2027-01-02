import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { orderChanged } from "../lib/emails/notice"
import { followEdit } from "../lib/print-board/follow-edit"

/** A piece taken out of an order is not printed any more, and a changed number of pieces is the number to print */
export default async function printJobsFollowEdit({ event, container }: SubscriberArgs<{ order_id?: string }>) {
  const orderId = event.data.order_id
  if (!orderId) return
  await followEdit(container, orderId)
  orderChanged(container, orderId)
}

export const config: SubscriberConfig = {
  event: "order-edit.confirmed",
  context: { subscriberId: "print-jobs-follow-edit" },
}
