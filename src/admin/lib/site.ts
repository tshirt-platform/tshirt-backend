import type { PageSummary, PageView } from "../../api/admin/content-pages/helpers"
import type { ContentPageData } from "../../modules/content-page/service"
import type { GroupName, SiteGroups } from "../../lib/site/groups"
import type { SiteUploadUse } from "../../lib/site/files"
import type { CatalogText } from "../../lib/site/texts"
import { call, json } from "./api"

export type { CatalogText, GroupName, PageSummary, PageView, SiteGroups, SiteUploadUse }

export type SiteView = {
  groups: SiteGroups
  versions: Record<GroupName, string | null>
  texts: Record<string, string>
  pages: { slug: string; title: string; published: boolean }[]
  /** Where the store is, for links to it. Null when STORE_CORS names no address */
  store_origin: string | null
}

const SITE = "/admin/site"
const PAGES = "/admin/content-pages"

export const problemText = (e: unknown, fallback: string): string => (e instanceof Error && e.message ? e.message : fallback)

export async function fetchSite(): Promise<SiteView> {
  return (await call(SITE)).json()
}

export async function saveGroup<G extends GroupName>(group: G, value: SiteGroups[G], version: string | null): Promise<{ value: SiteGroups[G]; version: string | null }> {
  return (await call(`${SITE}/${group}`, json("PUT", { value, version }))).json()
}

/** Answers the address to save for the picture */
export async function uploadSitePicture(blob: Blob, use: SiteUploadUse): Promise<string> {
  const res = await call(`${SITE}/files?use=${use}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: blob })
  return ((await res.json()) as { url: string }).url
}

export type TextsView = { catalog: CatalogText[] | null; texts: Record<string, string>; message: string | null }

export async function fetchTexts(): Promise<TextsView> {
  return (await call(`${SITE}/texts`)).json()
}

export async function saveTexts(changes: Record<string, string | null>): Promise<Record<string, string>> {
  const body: { texts: Record<string, string> } = await (await call(`${SITE}/texts`, json("PUT", { changes }))).json()
  return body.texts
}

export async function listPages(): Promise<{ content_pages: PageSummary[]; store_origin: string | null }> {
  return (await call(PAGES)).json()
}

export async function fetchPage(id: string): Promise<{ content_page: PageView; store_origin: string | null }> {
  return (await call(`${PAGES}/${encodeURIComponent(id)}`)).json()
}

export async function createPage(page: ContentPageData): Promise<PageView> {
  return ((await (await call(PAGES, json("POST", page))).json()) as { content_page: PageView }).content_page
}

export async function changePage(id: string, version: string, change: Partial<ContentPageData>): Promise<PageView> {
  return ((await (await call(`${PAGES}/${id}`, json("POST", { ...change, version }))).json()) as { content_page: PageView }).content_page
}

export async function deletePage(id: string): Promise<void> {
  await call(`${PAGES}/${id}`, { method: "DELETE" })
}

export async function orderPages(ids: string[]): Promise<void> {
  await call(`${PAGES}/order`, json("PUT", { ids }))
}

/** The list with one of its entries moved a step; the same list when there is nowhere to go */
export function moved<T>(list: T[], at: number, by: -1 | 1): T[] {
  const to = at + by
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  ;[next[at], next[to]] = [next[to], next[at]]
  return next
}
