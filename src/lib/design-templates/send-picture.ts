import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { DesignTemplateRow } from "../../modules/design-template/service"
import { readPicture, versionOf } from "./files"

/**
 * One picture of a template. Asked for with ?v=<version>, which changes with the picture, it keeps for ever.
 * Pictures come through here and not from the bucket, so they can be drawn on a canvas without CORS rules on it.
 */
export async function sendPicture(req: MedusaRequest, res: MedusaResponse, template: DesignTemplateRow | null, scope: "public" | "private"): Promise<void> {
  const { file } = req.params
  const key = file === "picture" ? template?.picture_key : file === "thumb" ? (template?.thumb_key ?? template?.picture_key) : null
  try {
    const found = key ? await readPicture(key) : null
    if (!key || !found) {
      res.status(404).json({ message: "Not found" })
      return
    }
    res.setHeader("Content-Type", found.contentType)
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("Cache-Control", req.query.v === versionOf(key) ? `${scope}, max-age=31536000, immutable` : "no-store")
    res.status(200).send(found.bytes)
  } catch (e) {
    console.error("[design-templates] read failed:", e)
    res.status(502).json({ message: "Could not read the picture" })
  }
}
