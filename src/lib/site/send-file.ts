import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readSiteFile } from "./files"

/** One uploaded picture. Its name is random and never used again, so it keeps for ever */
export async function sendSiteFile(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  try {
    const found = await readSiteFile(req.params.name)
    if (!found) {
      res.setHeader("Cache-Control", "no-store")
      res.status(404).json({ message: "Not found" })
      return
    }
    res.setHeader("Content-Type", found.contentType)
    res.setHeader("X-Content-Type-Options", "nosniff")
    // Should anything but a picture ever get here, opening it runs nothing
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox")
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin")
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable")
    res.status(200).send(found.bytes)
  } catch (e) {
    console.error("[site-files] read failed:", e)
    res.setHeader("Cache-Control", "no-store")
    res.status(502).json({ message: "Could not read the picture" })
  }
}
