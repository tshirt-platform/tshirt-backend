import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { transferPageOf } from "../../../../lib/transfer/public-route"

/** Where to transfer an order's money, and whether it has arrived */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const page = await transferPageOf(req, res)
  if (!page) return
  res.setHeader("Cache-Control", "no-store")
  res.json({ payment: page })
}
