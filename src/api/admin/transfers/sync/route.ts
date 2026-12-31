import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { reconcile } from "../../../../lib/transfer/reconcile"

/** The same check the job makes every quarter of an hour, now */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const result = await reconcile(req.scope)
  if (result.ok) res.json(result)
  else res.status(400).json({ message: result.message })
}
