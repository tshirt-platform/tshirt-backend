import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { newContent } from "../../../lib/design-templates/save"
import { storeOrigins } from "../../../lib/design-templates/store-origins"
import { forAdmin } from "../../../lib/design-templates/view"
import { MAX_TEMPLATES } from "../../../modules/design-template/service"
import { firstMessage } from "../print-board/validators"
import { saveFailed, templatesOf } from "./helpers"
import { createTemplateSchema } from "./validators"

/** Every template in the shop's order, and where the store that draws them is */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const rows = await templatesOf(req).listInOrder()
  res.json({ design_templates: rows.map(forAdmin), store_origins: storeOrigins() })
}

export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = createTemplateSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const { copy_of, kind, name, cloth, is_visible, product_types, product_ids } = body.data
  const templates = templatesOf(req)
  try {
    if ((await templates.listInOrder()).length >= MAX_TEMPLATES) {
      res.status(400).json({ message: `Đã đủ ${MAX_TEMPLATES} mẫu. Hãy xoá bớt mẫu cũ.` })
      return
    }
    const content = await newContent(kind, body.data, copy_of ? await templates.find(copy_of) : null)
    const row = await templates.addAfter({ kind, name, cloth, is_visible, product_types, product_ids, ...content }, copy_of ?? null)
    res.status(201).json({ design_template: forAdmin(row) })
  } catch (e) {
    saveFailed(res, e)
  }
}
