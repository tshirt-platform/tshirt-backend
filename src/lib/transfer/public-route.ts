import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { clientKey, createRateLimiter } from "../rate-limit"
import { askedTooOften, refuse, TOO_MANY } from "../refusal"
import { loadTransferPage, type TransferPage } from "./page"

// The page asks every few seconds, and a whole office may share one address
const limiter = createRateLimiter(900, 10 * 60 * 1000)

/** The order named in the address, or null once the refusal has been sent. The long id is all that opens it */
export async function transferPageOf(req: MedusaRequest, res: MedusaResponse): Promise<TransferPage | null> {
  if (askedTooOften(res, limiter.hit(clientKey(req)), TOO_MANY)) return null
  const { orderId } = req.params
  const page = /^order_[0-9A-Za-z]{10,40}$/.test(orderId) ? await loadTransferPage(req.scope, orderId) : null
  if (!page) refuse(res, 404, { code: "transfer_not_found", message: "Không tìm thấy khoản chuyển khoản của đơn này" })
  return page
}
