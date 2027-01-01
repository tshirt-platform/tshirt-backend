import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cleanupSchema, hasOwnAddress, NO_ADDRESS, saveCleanup, viewCleanup } from "../../../../lib/design-cleanup/settings"
import { firstMessage } from "../../print-board/validators"

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(await viewCleanup(req.scope))
}

export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = cleanupSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  if (body.data.enabled && !hasOwnAddress()) {
    res.status(400).json({ message: NO_ADDRESS })
    return
  }
  await saveCleanup(req.scope, body.data)
  res.json(await viewCleanup(req.scope))
}
