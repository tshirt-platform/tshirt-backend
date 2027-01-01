import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { termsOfOrder, TERMS_FIELDS, type TermsOrder } from "../lib/discounts/load-terms"

/** Notes what discounts held when an order was placed, for when it is edited later. A lost event is made up for by the first edit */
export default async function orderTerms({ event, container }: SubscriberArgs<{ id: string }>) {
  const { data } = await container.resolve("query").graph({ entity: "order", fields: TERMS_FIELDS, filters: { id: event.data.id } })
  const order = data[0] as unknown as TermsOrder | undefined
  if (order) await termsOfOrder(container, order, new Date())
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "order-terms" },
}
