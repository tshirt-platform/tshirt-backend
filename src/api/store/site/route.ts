import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadSite, pagesOf, siteForStore } from "../../../lib/site/load"

/** Everything the shop edits about its own site: name, colours, menus, home page, texts and the list of pages */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const [site, pages] = await Promise.all([loadSite(req.scope), pagesOf(req.scope).listInOrder({ published: true })])
  res.setHeader("Cache-Control", "public, max-age=20")
  res.json({ site: siteForStore(site, pages) })
}
