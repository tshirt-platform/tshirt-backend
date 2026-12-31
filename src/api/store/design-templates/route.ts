import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { forStore, isOffered, kindOf } from "../../../lib/design-templates/view"
import { DESIGN_TEMPLATE_MODULE } from "../../../modules/design-template"
import type DesignTemplateService from "../../../modules/design-template/service"

const ID = /^[\w-]{1,64}$/

/** The ready-made designs customers may start from, in the shop's order; ?product_id= leaves those offered for it */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const { product_id } = req.query
  if (product_id !== undefined && (typeof product_id !== "string" || !ID.test(product_id))) {
    res.status(400).json({ message: "Invalid product_id" })
    return
  }
  const templates: DesignTemplateService = req.scope.resolve(DESIGN_TEMPLATE_MODULE)
  let rows = await templates.listInOrder({ is_visible: true })
  if (product_id) {
    const [product] = await req.scope
      .resolve(Modules.PRODUCT)
      .listProducts({ id: product_id }, { select: ["id", "handle", "metadata"], take: 1 })
    const kind = product ? kindOf(product) : null
    rows = rows.filter((t) => isOffered(t, kind))
  }
  // Together with the store's own half minute, a change is out within a minute
  res.setHeader("Cache-Control", "public, max-age=20")
  res.json({ design_templates: rows.map(forStore) })
}
