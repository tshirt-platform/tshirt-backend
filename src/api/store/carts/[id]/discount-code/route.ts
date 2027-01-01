import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { networkOf } from "../../../../../lib/ai-pictures/network"
import { applyCode, removeCode } from "../../../../../lib/discounts/apply-code"
import { clientKey, createRateLimiter } from "../../../../../lib/rate-limit"

const bodySchema = z.object({ code: z.string().trim().min(1).max(64) })

// Codes are short words people can guess at; a customer mistyping one needs far fewer tries
const limiter = createRateLimiter(20, 10 * 60 * 1000)

/** Puts a discount code on the cart. The store reads the cart again afterwards */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const verdict = limiter.hit(networkOf(clientKey(req)))
  if (!verdict.allowed) {
    res.setHeader("Retry-After", String(verdict.retryAfterSeconds))
    res.status(429).json({ message: "Bạn đã thử nhiều mã quá. Hãy đợi ít phút rồi thử lại." })
    return
  }
  const body = bodySchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: "Hãy nhập mã giảm giá." })
    return
  }
  const result = await applyCode(req.scope, req.params.id, body.data.code)
  if ("code" in result) res.json({ code: result.code })
  else if ("closed" in result) res.status(409).json({ message: result.closed })
  else res.status(400).json({ message: result.message, reason: result.problem })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const closed = await removeCode(req.scope, req.params.id)
  if (closed) res.status(409).json({ message: closed })
  else res.json({ code: null })
}
