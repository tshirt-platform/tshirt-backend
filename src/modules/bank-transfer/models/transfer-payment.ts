import { model } from "@medusajs/framework/utils"

/** What one order has to transfer, and the code its transfers are recognised by */
const TransferPayment = model.define("transfer_payment", {
  id: model.id({ prefix: "tpay" }).primaryKey(),
  order_id: model.text().unique(),
  code: model.text().unique(),
  plan: model.enum(["deposit", "full"]),
  /** Of a deposit, as it was when the order was placed */
  percent: model.number().nullable(),
  total: model.bigNumber(),
  /** What has to arrive before the order is printed */
  due: model.bigNumber(),
  /** Set once the money is there or an admin confirmed it. Printing waits while it is empty */
  released_at: model.dateTime().index().nullable(),
  /** The total received so far according to an admin, for money SePay did not report */
  confirmed_total: model.bigNumber().nullable(),
  confirmed_by: model.text().nullable(),
  confirmed_note: model.text().nullable(),
  confirmed_at: model.dateTime().nullable(),
  /** Sent back to the customer by hand, all together */
  returned_total: model.bigNumber().default(0),
  returned_by: model.text().nullable(),
  returned_note: model.text().nullable(),
  returned_at: model.dateTime().nullable(),
  /** Money came in that Medusa's payment does not show yet */
  unsettled: model.boolean().default(false),
})

export default TransferPayment
