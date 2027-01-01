import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { refuse } from "../../../../../lib/refusal"
import { transferPageOf } from "../../../../../lib/transfer/public-route"

const MAX_BYTES = 2 * 1024 * 1024

/**
 * The QR picture as a file. An iPhone only saves it to Photos through its share sheet, for which the page needs
 * the bytes, and the server that draws the picture does not let another site read them.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const page = await transferPageOf(req, res)
  if (!page) return
  const picture = page.transfer && (await fetchPicture(page.transfer.qr_url))
  if (!picture) {
    refuse(res, page.transfer ? 502 : 404, { code: "qr_unavailable", message: "Không lấy được ảnh QR lúc này" })
    return
  }
  res.setHeader("Content-Type", "image/png")
  res.setHeader("Cache-Control", "no-store")
  res.status(200).send(picture)
}

/** The address is ours, made from the shop's settings; only a PNG of a sensible size is passed on */
async function fetchPicture(url: string): Promise<Buffer | null> {
  try {
    const answer = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" })
    if (!answer.ok || !answer.headers.get("content-type")?.startsWith("image/png")) return null
    const bytes = Buffer.from(await answer.arrayBuffer())
    return bytes.length > 0 && bytes.length <= MAX_BYTES ? bytes : null
  } catch {
    return null
  }
}
