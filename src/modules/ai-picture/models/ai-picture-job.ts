import { model } from "@medusajs/framework/utils"

/**
 * One request of a customer for AI pictures. Rows are never deleted: the daily limits and the month's
 * total are added up from them. What a person typed is cleared after some days.
 */
const AiPictureJob = model.define("ai_picture_job", {
  id: model.id({ prefix: "aipic" }).primaryKey(),
  /** Made by the browser for each press of the button, so a repeated one finds this row instead of paying again */
  request_key: model.text().unique(),
  /** A random id kept in the customer's browser */
  visitor: model.text(),
  /** Keyed hash of the network address: enough to count by, and not an address */
  address: model.text(),
  status: model.enum(["running", "done", "failed"]),
  /** Why it failed, one of FAILURES */
  failure: model.text().nullable(),
  prompt: model.text(),
  provider: model.text(),
  quality: model.text(),
  /** Pictures the service may have charged for. Starts at what was asked and only goes down when it is sure */
  charged: model.number(),
  /** Storage keys of the pictures. Written before they are stored, so only those of a done job are sure to be there */
  files: model.json().nullable(),
}).indexes([{ on: ["created_at"] }])

export default AiPictureJob
