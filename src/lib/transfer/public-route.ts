import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { clientKey, createRateLimiter } from "../rate-limit"
import { loadTransferPage, type TransferPage } from "./page"

// The page asks every few seconds, and a whole office may share one address
const limiter = createRateLimiter(900, 10 * 60 * 1000)

/** The order named in the address, or null once the refusal has been sent. The long id is all that opens it */
export async function transferPageOf(req: MedusaRequest, res: MedusaResponse): Promise<TransferPage | null> {
  const verdict = limiter.hit(clientKey(req))
  if (!verdict.allowed) {
    res.setHeader("Retry-After", String(verdict.retryAfterSeconds))
    res.status(429).json({ message: "Thử quá nhiều lần, vui lòng đợi ít phút rồi thử lại" })
    return null
  }
  const { orderId } = req.params
  const page = /^order_[0-9A-Za-z]{10,40}$/.test(orderId) ? await loadTransferPage(req.scope, orderId) : null
  if (!page) res.status(404).json({ message: "Không tìm thấy khoản chuyển khoản của đơn này" })
  return page
}
