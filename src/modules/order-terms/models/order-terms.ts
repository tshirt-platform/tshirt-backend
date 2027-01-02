import { model } from "@medusajs/framework/utils"

/** The discounts an order was placed with, as they were on that day. The terms are written once and never changed */
const OrderTerms = model.define("order_terms", {
  id: model.id({ prefix: "oterms" }).primaryKey(),
  order_id: model.text().unique(),
  /** lib/discounts/terms.ts */
  terms: model.json(),
  /** When the use of its codes was given back, because the order was cancelled */
  uses_returned_at: model.dateTime().nullable(),
})

export default OrderTerms
