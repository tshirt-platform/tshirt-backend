import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Medusa takes codes with a new cart, a changed cart and on a route of their own, without a limit on guessing and
 * with an answer that tells which codes exist. Here they only go through /store/carts/:id/discount-code.
 */
export function refusePromoCodes(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction): void {
  const body = req.body as { promo_codes?: unknown } | null | undefined
  if (body && typeof body === "object" && "promo_codes" in body) {
    res.status(400).json({ code: "discount_one_door", message: "Send a discount code to /store/carts/:id/discount-code" })
    return
  }
  next()
}
