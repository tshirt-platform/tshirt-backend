import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pictureJobs } from "../../../../../lib/ai-pictures/deps"
import { readPicture } from "../../../../../lib/ai-pictures/files"
import { clientKey, createRateLimiter } from "../../../../../lib/rate-limit"
import { askedTooOften, refuse } from "../../../../../lib/refusal"

/** A reload reads up to four, of several megabytes each, and many phones share one address */
const limiter = createRateLimiter(300, 10 * 60 * 1000)

/** One picture, through here and not from the bucket, so the editor can draw it on a canvas without CORS rules on it */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  if (askedTooOften(res, limiter.hit(clientKey(req)), { code: "ai_pictures_busy", message: "Ảnh đang được tải nhiều quá. Hãy thử lại sau ít phút." })) return
  const { id, index } = req.params
  const job = /^\d$/.test(index) ? await pictureJobs(req.scope).find(id) : null
  const key = job?.status === "done" ? job.files?.[Number(index)] : undefined
  try {
    const bytes = key ? await readPicture(key) : null
    if (!bytes) {
      refuse(res, 404, { code: "ai_picture_gone", message: "Ảnh này không còn nữa. Hãy tạo lại." })
      return
    }
    res.setHeader("Content-Type", "image/png")
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("Cache-Control", "private, max-age=86400, immutable")
    res.status(200).send(bytes)
  } catch (e) {
    req.scope.resolve("logger").error(`AI pictures: ${id}: could not read a picture: ${e instanceof Error ? e.message : String(e)}`)
    refuse(res, 502, { code: "ai_picture_unread", message: "Chưa tải được ảnh. Hãy thử lại." })
  }
}
