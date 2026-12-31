import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { sendPicture } from "../../../../../../lib/design-templates/send-picture"
import { templatesOf } from "../../../helpers"

/** `picture` or `thumb`, of hidden templates too */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  await sendPicture(req, res, await templatesOf(req).find(req.params.id), "private")
}
