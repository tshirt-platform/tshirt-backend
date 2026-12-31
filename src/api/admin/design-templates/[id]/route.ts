import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { contentChange } from "../../../../lib/design-templates/save"
import { forAdmin } from "../../../../lib/design-templates/view"
import { firstMessage } from "../../print-board/validators"
import { notFound, saveFailed, templatesOf } from "../helpers"
import { updateTemplateSchema } from "../validators"

/** Changes what the body names and leaves the rest */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = updateTemplateSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const templates = templatesOf(req)
  const current = await templates.find(req.params.id)
  if (!current) return notFound(res)
  try {
    const { lines: _lines, picture_key: _picture, thumb_key: _thumb, ...about } = body.data
    const content = await contentChange(current.kind, body.data, current.cloth)
    const row = await templates.updateDesignTemplates({ id: current.id, ...about, ...content })
    res.json({ design_template: forAdmin(row) })
  } catch (e) {
    saveFailed(res, e)
  }
}

/** Designs and orders made from it carry their own copy, so nothing else changes */
export async function DELETE(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const templates = templatesOf(req)
  if (!(await templates.find(req.params.id))) return notFound(res)
  await templates.softDeleteDesignTemplates([req.params.id])
  res.json({ id: req.params.id, object: "design_template", deleted: true })
}
