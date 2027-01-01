import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { storeOrigins } from "../../../lib/design-templates/store-origins"
import { loadSite, pagesOf } from "../../../lib/site/load"

/** Every group as the store shows it now, with the version to send back when saving */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const [site, pages] = await Promise.all([loadSite(req.scope), pagesOf(req.scope).listInOrder()])
  res.json({
    ...site,
    pages: pages.map(({ slug, title, published }) => ({ slug, title, published })),
    store_origin: storeOrigins()[0] ?? null,
  })
}
