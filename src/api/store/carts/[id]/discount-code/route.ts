import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { networkOf } from "../../../../../lib/ai-pictures/network"
import { applyCode, removeCode } from "../../../../../lib/discounts/apply-code"
import { PROBLEM } from "../../../../../lib/discounts/code-problem"
import { clientKey, createRateLimiter } from "../../../../../lib/rate-limit"
import { askedTooOften, refuse } from "../../../../../lib/refusal"

const bodySchema = z.object({ code: z.string().trim().min(1).max(64) })

// Codes are short words people can guess at; a customer mistyping one needs far fewer tries
const limiter = createRateLimiter(20, 10 * 60 * 1000)
const TOO_MANY_CODES = { code: "discount_too_many", message: "Bạn đã thử nhiều mã quá. Hãy đợi ít phút rồi thử lại." }

/** Puts a discount code on the cart. The store reads the cart again afterwards */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  if (askedTooOften(res, limiter.hit(networkOf(clientKey(req))), TOO_MANY_CODES)) return
  const body = bodySchema.safeParse(req.body ?? {})
  if (!body.success) {
    refuse(res, 400, { code: "discount_empty", message: "Hãy nhập mã giảm giá." })
    return
  }
  // No code holds these, and the database refuses to even look for some of them
  if (/\p{Cc}/u.test(body.data.code)) {
    refuse(res, 400, { code: "discount_unknown", message: PROBLEM.unknown })
    return
  }
  const result = await applyCode(req.scope, req.params.id, body.data.code)
  if ("code" in result) res.json({ code: result.code })
  else if ("closed" in result) refuse(res, 409, result.closed)
  else refuse(res, 400, { code: `discount_${result.problem}`, message: result.message, ...(result.values && { values: result.values }) })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const closed = await removeCode(req.scope, req.params.id)
  if (closed) refuse(res, 409, closed)
  else res.json({ code: null })
}
