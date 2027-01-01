import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadSite, pagesOf } from "../../../../lib/site/load"
import { fillPlaceholders } from "../../../../lib/site/placeholders"

/** One published page, with the shop's contact details filled in */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const page = await pagesOf(req.scope).find({ slug: req.params.slug, published: true })
  if (!page) {
    res.status(404).json({ code: "page_not_found", message: "Không tìm thấy trang này" })
    return
  }
  const { groups } = await loadSite(req.scope)
  const facts = { name: groups.brand.name, contact: groups.contact, delivery: groups.delivery.promised }
  const { slug, title, seo_title, seo_description, updated_at } = page
  res.setHeader("Cache-Control", "public, max-age=20")
  res.json({ page: { slug, title, body: fillPlaceholders(page.body, facts), seo_title, seo_description, updated_at } })
}
