import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pagesOf } from "../../../../lib/site/load"
import { firstMessage } from "../../print-board/validators"
import { pageOrderSchema } from "../validators"

/** The order of the links at the foot of the store */
export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = pageOrderSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const pages = pagesOf(req.scope)
  await pages.reorder(body.data.ids)
  res.json({ ids: (await pages.listInOrder()).map((p) => p.id) })
}
