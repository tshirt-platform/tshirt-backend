import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { TemplateProblem } from "../../../lib/design-templates/save"
import { DESIGN_TEMPLATE_MODULE } from "../../../modules/design-template"
import type DesignTemplateService from "../../../modules/design-template/service"

export const templatesOf = (req: MedusaRequest): DesignTemplateService => req.scope.resolve(DESIGN_TEMPLATE_MODULE)

export const notFound = (res: MedusaResponse): void => {
  res.status(404).json({ message: "Không tìm thấy mẫu này. Có thể nó vừa bị xoá." })
}

/** Answers what the shop can act on; anything else is about the place files are kept in */
export function saveFailed(res: MedusaResponse, e: unknown): void {
  if (e instanceof TemplateProblem) {
    res.status(400).json({ message: e.message })
    return
  }
  console.error("[design-templates] saving failed:", e)
  res.status(502).json({ message: "Chưa lưu được. Hãy kiểm tra nơi lưu file rồi thử lại." })
}
