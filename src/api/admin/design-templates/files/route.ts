import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { storePicture } from "../../../../lib/design-templates/files"
import { imageProblem, readImage, UPLOADS } from "../../../../lib/design-templates/image"
import { readBody } from "../../../../lib/read-body"
import { saveFailed } from "../helpers"

/** Takes the raw bytes of a picture (?use=picture) or of its small copy (?use=thumb); saving a template names the key */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const use = req.query.use
  if (use !== "picture" && use !== "thumb") {
    res.status(400).json({ message: "Không rõ ảnh dùng làm gì." })
    return
  }
  const bytes = await readBody(req, UPLOADS[use].maxBytes)
  if (!bytes) {
    res.status(413).json({ message: `Ảnh nặng quá (tối đa ${UPLOADS[use].maxBytes / 1024 / 1024} MB).` })
    return
  }
  const info = readImage(bytes)
  const problem = imageProblem(use, info)
  if (problem || !info) {
    res.status(400).json({ message: problem })
    return
  }
  try {
    res.status(201).json({ key: await storePicture(bytes, info.type), width: info.width, height: info.height })
  } catch (e) {
    saveFailed(res, e)
  }
}
