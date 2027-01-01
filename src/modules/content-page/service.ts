import { createHash } from "node:crypto"
import type { InferTypeOf } from "@medusajs/framework/types"
import { InjectTransactionManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"
import { lockByName, type Shared } from "../../lib/advisory-lock"
import { OutdatedError } from "../../lib/outdated"
import ContentPage from "./models/content-page"

export type ContentPageRow = InferTypeOf<typeof ContentPage>
export type ContentPageData = Pick<ContentPageRow, "slug" | "title" | "body" | "published" | "in_footer" | "seo_title" | "seo_description">

/** The admin list and the store's menu both read all of them */
export const MAX_PAGES = 100
const LOCK = "content-page"

export class SlugTakenError extends Error {
  constructor(slug: string) {
    super(`Đường dẫn “${slug}” đã có trang khác dùng.`)
  }
}
export class TooManyPagesError extends Error {
  constructor() {
    super(`Đã đủ ${MAX_PAGES} trang. Hãy xoá bớt trang cũ.`)
  }
}

/** Changes with what the page says and not with its place in the list, which others may move while it is being edited */
export const versionOfPage = (p: ContentPageData): string =>
  createHash("sha256")
    .update(JSON.stringify([p.slug, p.title, p.body, p.published, p.in_footer, p.seo_title, p.seo_description]))
    .digest("hex")
    .slice(0, 16)

/** Every change waits for the one before it, so that a check still holds when its result is written */
class ContentPageService extends MedusaService({ ContentPage }) {
  async listInOrder(filters: { published?: boolean } = {}, shared: Shared = {}): Promise<ContentPageRow[]> {
    return this.listContentPages(filters, { order: { rank: "ASC", created_at: "ASC" }, take: MAX_PAGES }, shared)
  }

  async find(by: { id: string } | { slug: string; published: true }, shared: Shared = {}): Promise<ContentPageRow | null> {
    const [row] = await this.listContentPages(by, { take: 1 }, shared)
    return row ?? null
  }

  /** Listed after the others */
  @InjectTransactionManager()
  async add(data: ContentPageData, @MedusaContext() shared: Shared = {}): Promise<ContentPageRow> {
    await lockByName(shared, LOCK)
    const rows = await this.listInOrder({}, shared)
    if (rows.length >= MAX_PAGES) throw new TooManyPagesError()
    if (rows.some((r) => r.slug === data.slug)) throw new SlugTakenError(data.slug)
    return this.createContentPages({ ...data, rank: Math.max(-1, ...rows.map((r) => r.rank)) + 1 }, shared)
  }

  /** `version` is the one the change was made from. Null when there is no such page any more */
  @InjectTransactionManager()
  async revise(id: string, version: string, data: Partial<ContentPageData>, @MedusaContext() shared: Shared = {}): Promise<ContentPageRow | null> {
    await lockByName(shared, LOCK)
    const current = await this.find({ id }, shared)
    if (!current) return null
    if (versionOfPage(current) !== version) throw new OutdatedError()
    const [holder] = data.slug === undefined ? [] : await this.listContentPages({ slug: data.slug }, { take: 1 }, shared)
    if (holder && holder.id !== id) throw new SlugTakenError(holder.slug)
    return this.updateContentPages({ id, ...data }, shared)
  }

  /** Numbers the pages in this order. Ones it does not name, such as a colleague's new one, follow after */
  @InjectTransactionManager()
  async reorder(ids: string[], @MedusaContext() shared: Shared = {}): Promise<void> {
    await lockByName(shared, LOCK)
    const rows = await this.listInOrder({}, shared)
    const named = [...new Set(ids)].flatMap((id) => rows.find((r) => r.id === id) ?? [])
    const all = [...named, ...rows.filter((r) => !named.includes(r))]
    // Written by hand, because customers are shown when a page last changed, and moving it changes nothing in it
    for (const [rank, row] of all.entries()) {
      if (row.rank !== rank) await shared.transactionManager?.execute("update content_page set rank = ? where id = ?", [rank, row.id])
    }
  }
}

export default ContentPageService
