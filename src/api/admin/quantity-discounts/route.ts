import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { promotions } from "../../../lib/discounts/cart"
import { firstMessage } from "../print-board/validators"
import { refuseTiers, tiersSchema } from "./validators"

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(await promotions(req.scope).readQuantityTiers())
}

export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = tiersSchema.safeParse(req.body ?? {})
  const refusal = body.success ? refuseTiers(body.data) : firstMessage(body.error)
  if (!body.success || refusal) {
    res.status(400).json({ message: refusal })
    return
  }
  const service = promotions(req.scope)
  await service.saveQuantityTiers(body.data)
  res.json(await service.readQuantityTiers())
}
