import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readImage } from "../../../../lib/design-templates/image"
import { readBody } from "../../../../lib/read-body"
import { isSiteUploadUse, SITE_UPLOADS, siteImageProblem, storeSiteFile } from "../../../../lib/site/files"

/** Takes the raw bytes of a picture, ?use= logo, favicon, share or content, and answers the address to save for it */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const { use } = req.query
  if (!isSiteUploadUse(use)) {
    res.status(400).json({ message: "Không rõ ảnh dùng làm gì." })
    return
  }
  const { maxBytes } = SITE_UPLOADS[use]
  const bytes = await readBody(req, maxBytes)
  if (!bytes) {
    res.status(413).json({ message: `Ảnh nặng quá (tối đa ${maxBytes / 1024 / 1024} MB).` })
    return
  }
  const info = readImage(bytes)
  const problem = siteImageProblem(use, info, bytes)
  if (problem || !info) {
    res.status(400).json({ message: problem })
    return
  }
  try {
    res.status(201).json({ url: await storeSiteFile(bytes, info.type), width: info.width, height: info.height })
  } catch (e) {
    console.error("[site-files] saving failed:", e)
    res.status(502).json({ message: "Chưa lưu được ảnh. Hãy kiểm tra nơi lưu file trong Cài đặt > Lưu trữ file rồi thử lại." })
  }
}
