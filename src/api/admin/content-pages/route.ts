import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { storeOrigins } from "../../../lib/design-templates/store-origins"
import { pagesOf } from "../../../lib/site/load"
import { firstMessage } from "../print-board/validators"
import { answerStored, pageRefused, summaryOf } from "./helpers"
import { createPageSchema } from "./validators"

/** Every page in the shop's order, drafts too */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const rows = await pagesOf(req.scope).listInOrder()
  res.json({ content_pages: rows.map(summaryOf), store_origin: storeOrigins()[0] ?? null })
}

export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = createPageSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  try {
    const { id } = await pagesOf(req.scope).add(body.data)
    await answerStored(req, res, id, 201)
  } catch (e) {
    pageRefused(res, e)
  }
}
