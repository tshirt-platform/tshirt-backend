import type { MedusaResponse } from "@medusajs/framework/http"
import { OutdatedError } from "../../../lib/outdated"
import { SlugTakenError, TooManyPagesError, versionOfPage, type ContentPageRow } from "../../../modules/content-page/service"

/** A page in the list, without its text */
export const summaryOf = (p: ContentPageRow) => ({
  id: p.id, slug: p.slug, title: p.title, published: p.published, in_footer: p.in_footer, updated_at: p.updated_at, version: versionOfPage(p),
})
export const pageOf = (p: ContentPageRow) => ({ ...summaryOf(p), body: p.body, seo_title: p.seo_title, seo_description: p.seo_description })
export type PageSummary = Omit<ReturnType<typeof summaryOf>, "updated_at"> & { updated_at: string }
export type PageView = PageSummary & Pick<ContentPageRow, "body" | "seo_title" | "seo_description">

export const pageNotFound = (res: MedusaResponse): void => {
  res.status(404).json({ message: "Không tìm thấy trang này. Có thể nó vừa bị xoá." })
}

/** Answers what a person can act on; anything else is for Medusa's own error answer */
export function pageRefused(res: MedusaResponse, e: unknown): void {
  const status = e instanceof OutdatedError ? 409 : e instanceof SlugTakenError || e instanceof TooManyPagesError ? 400 : null
  if (!status) throw e
  res.status(status).json({ message: (e as Error).message })
}
