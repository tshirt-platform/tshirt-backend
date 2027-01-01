import { model } from "@medusajs/framework/utils"

/**
 * One email about one order. `key` is the order and the kind, so an event that comes twice, or on two
 * servers, finds the row that is already there. The address is not kept: it is read from the order when sending.
 */
const OrderEmail = model.define("order_email", {
  id: model.id({ prefix: "omail" }).primaryKey(),
  key: model.text().unique(),
  order_id: model.text().index(),
  kind: model.text(),
  /** `sending` belongs to one server. `skipped`: no longer true or wanted by the time it could go out */
  state: model.enum(["pending", "sending", "sent", "failed", "skipped"]),
  attempts: model.number().default(0),
  /** How often an admin asked for it again */
  resends: model.number().default(0),
  /** An admin asked for this very one, so it goes out even when the order has moved on since */
  by_hand: model.boolean().default(false),
  /** When the thing it tells of happened. Emails of one order go out in this order */
  event_at: model.dateTime(),
  next_try_at: model.dateTime(),
  claimed_at: model.dateTime().nullable(),
  sent_at: model.dateTime().nullable(),
  /** Why the last try failed or it was skipped, in the admin's words */
  error: model.text().nullable(),
  /** It may have gone out all the same, so only a person sends it again */
  uncertain: model.boolean().default(false),
}).indexes([{ on: ["state", "next_try_at"] }])

export default OrderEmail
