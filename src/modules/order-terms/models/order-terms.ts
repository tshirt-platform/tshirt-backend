import { model } from "@medusajs/framework/utils"

/** The discounts an order was placed with, as they were on that day. Written once and never changed */
const OrderTerms = model.define("order_terms", {
  id: model.id({ prefix: "oterms" }).primaryKey(),
  order_id: model.text().unique(),
  /** lib/discounts/terms.ts */
  terms: model.json(),
})

export default OrderTerms
