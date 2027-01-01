import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { promotions } from "../../../lib/discounts/cart"

/** The discounts by quantity the shop gives now; empty while they are switched off. What a cart gets is worked out on the cart */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const { enabled, tiers } = await promotions(req.scope).readQuantityTiers()
  res.setHeader("Cache-Control", "public, max-age=20")
  res.json({ tiers: enabled ? tiers : [] })
}
