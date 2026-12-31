import { model } from "@medusajs/framework/utils"

/**
 * Every transaction SePay reported, whatever came of it. Only `matched` ones count for an order, and how
 * much an order received is always added up from these rows, so nothing can be counted twice.
 */
const BankTransaction = model.define("bank_transaction", {
  id: model.id({ prefix: "btx" }).primaryKey(),
  /** A webhook's number and the API's UUID name the same transaction differently; a row may carry both */
  webhook_id: model.text().unique().nullable(),
  api_id: model.text().unique().nullable(),
  status: model.enum(["matched", "unmatched", "wrong_account", "outgoing", "ignored"]).index(),
  /** Arrived after an admin had already confirmed the order by hand: perhaps the same money */
  review: model.boolean().default(false),
  transfer_payment_id: model.text().index().nullable(),
  /** The order it counts for, or the one its memo names when it does not count */
  order_id: model.text().nullable(),
  bank: model.text(),
  account_number: model.text(),
  sub_account: model.text(),
  direction: model.enum(["in", "out"]),
  amount: model.bigNumber(),
  code: model.text().nullable(),
  content: model.text(),
  description: model.text(),
  reference: model.text(),
  happened_at: model.dateTime().index(),
  /** Which admin assigned it to an order or set it aside */
  handled_by: model.text().nullable(),
})

export default BankTransaction
