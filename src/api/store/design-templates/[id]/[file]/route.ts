import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { sendPicture } from "../../../../../lib/design-templates/send-picture"
import { DESIGN_TEMPLATE_MODULE } from "../../../../../modules/design-template"
import type DesignTemplateService from "../../../../../modules/design-template/service"

/** `picture` or `thumb` of a template customers may see */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const templates: DesignTemplateService = req.scope.resolve(DESIGN_TEMPLATE_MODULE)
  const template = await templates.find(req.params.id)
  await sendPicture(req, res, template?.is_visible ? template : null, "public")
}
