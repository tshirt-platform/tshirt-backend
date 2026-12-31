import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { firstMessage } from "../../print-board/validators"
import { templatesOf } from "../helpers"
import { orderSchema } from "../validators"

/** The order customers see them in */
export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = orderSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const templates = templatesOf(req)
  await templates.reorder(body.data.ids)
  res.json({ ids: (await templates.listInOrder()).map((t) => t.id) })
}
