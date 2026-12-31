import { pipeline } from "node:stream/promises"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PrivateFileError } from "../../../../lib/private-files/cipher"
import { isExpired, isPrivateKey, openPrivateFile, privateKeyOf } from "../../../../lib/private-files/files"

const GONE = "File này đã hết hạn. File xuất chỉ giữ một ngày, hãy xuất lại"

/** Where the links to exports lead. The file is encrypted in the bucket and only readable through here */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("Cache-Control", "no-store")
  const key = privateKeyOf(req.params.name)
  if (!isPrivateKey(key) || isExpired(key)) {
    res.status(404).json({ message: GONE })
    return
  }
  let file: Awaited<ReturnType<typeof openPrivateFile>>
  try {
    file = await openPrivateFile(key)
  } catch (e) {
    console.error("[private-files] could not open a file:", e)
    const unreadable = e instanceof PrivateFileError
    res.status(unreadable ? 410 : 502).json({ message: unreadable ? "Không đọc được file này nữa, hãy xuất lại" : "Không lấy được file từ kho lưu trữ. Hãy thử lại sau ít phút" })
    return
  }
  if (!file) {
    res.status(404).json({ message: GONE })
    return
  }
  // Never shown in the browser, whatever type it claims
  res.setHeader("Content-Type", "application/octet-stream")
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(file.meta.filename)}`)
  // A file that fails half-way breaks the connection, so it does not pass for a complete one
  await pipeline(file.content, res).catch((e: unknown) => console.error("[private-files] download broke off:", e))
}
