import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { clientKey, createRateLimiter } from "../../../../lib/rate-limit"
import { loadTransferPage } from "../../../../lib/transfer/page"

// The page asks every few seconds, and a whole office may share one address
const limiter = createRateLimiter(900, 10 * 60 * 1000)

/** Where to transfer an order's money, and whether it has arrived */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const verdict = limiter.hit(clientKey(req))
  if (!verdict.allowed) {
    res.setHeader("Retry-After", String(verdict.retryAfterSeconds))
    res.status(429).json({ message: "Thử quá nhiều lần, vui lòng đợi ít phút rồi thử lại" })
    return
  }
  const { orderId } = req.params
  const page = /^order_[0-9A-Za-z]{10,40}$/.test(orderId) ? await loadTransferPage(req.scope, orderId) : null
  if (!page) {
    res.status(404).json({ message: "Không tìm thấy khoản chuyển khoản của đơn này" })
    return
  }
  res.setHeader("Cache-Control", "no-store")
  res.json({ payment: page })
}
