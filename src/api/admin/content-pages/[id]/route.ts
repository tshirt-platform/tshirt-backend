import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { storeOrigins } from "../../../../lib/design-templates/store-origins"
import { pagesOf } from "../../../../lib/site/load"
import { firstMessage } from "../../print-board/validators"
import { answerStored, pageNotFound, pageOf, pageRefused } from "../helpers"
import { updatePageSchema } from "../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const row = await pagesOf(req.scope).find({ id: req.params.id })
  if (!row) return pageNotFound(res)
  res.json({ content_page: pageOf(row), store_origin: storeOrigins()[0] ?? null })
}

/** Changes what the body names and leaves the rest */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = updatePageSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const { version, ...change } = body.data
  try {
    const row = await pagesOf(req.scope).revise(req.params.id, version, change)
    if (!row) return pageNotFound(res)
    await answerStored(req, res, row.id)
  } catch (e) {
    pageRefused(res, e)
  }
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const pages = pagesOf(req.scope)
  if (!(await pages.find({ id: req.params.id }))) return pageNotFound(res)
  await pages.softDeleteContentPages([req.params.id])
  res.json({ id: req.params.id, object: "content_page", deleted: true })
}
