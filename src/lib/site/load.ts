import { CONTENT_PAGE_MODULE } from "../../modules/content-page"
import type ContentPageService from "../../modules/content-page/service"
import type { ContentPageRow } from "../../modules/content-page/service"
import { SHOP_SETTINGS_MODULE } from "../../modules/shop-settings"
import type ShopSettingsService from "../../modules/shop-settings/service"
import type { Scope } from "../transfer/deps"
import { announcementForStore } from "./announcement"
import { SITE_DEFAULTS } from "./defaults"
import { GROUP_NAMES, GROUPS, type GroupName, type SiteGroups } from "./groups"

export const settingsOf = (scope: Scope): ShopSettingsService => scope.resolve(SHOP_SETTINGS_MODULE)
export const pagesOf = (scope: Scope): ContentPageService => scope.resolve(CONTENT_PAGE_MODULE)

/** Names of the rows in shop-settings */
export const keyOf = (group: GroupName): string => `site_${group}`
export const TEXTS_KEY = "site_texts"

/** A stored group. One that lacks a field added since gets its default, and one that makes no sense is shown as the default */
export function readGroup<G extends GroupName>(group: G, value: unknown): SiteGroups[G] {
  const stored = typeof value === "object" && value !== null ? value : {}
  const parsed = GROUPS[group].safeParse({ ...SITE_DEFAULTS[group], ...stored })
  return (parsed.success ? parsed.data : SITE_DEFAULTS[group]) as SiteGroups[G]
}

export const readTexts = (value: unknown): Record<string, string> =>
  Object.fromEntries(Object.entries(typeof value === "object" && value !== null ? value : {}).filter((e): e is [string, string] => typeof e[1] === "string"))

export interface Site {
  groups: SiteGroups
  /** When each group was last saved; null for one that never was */
  versions: Record<GroupName, string | null>
  texts: Record<string, string>
}

export async function loadSite(scope: Scope): Promise<Site> {
  const rows = await settingsOf(scope).listShopSettings({ key: [...GROUP_NAMES.map(keyOf), TEXTS_KEY] }, { take: GROUP_NAMES.length + 1 })
  const rowOf = (key: string) => rows.find((r) => r.key === key)
  const each = <T>(of: (g: GroupName) => T) => Object.fromEntries(GROUP_NAMES.map((g) => [g, of(g)]))
  return {
    groups: each((g) => readGroup(g, rowOf(keyOf(g))?.value)) as SiteGroups,
    versions: each((g) => {
      const row = rowOf(keyOf(g))
      return row ? new Date(row.updated_at).toISOString() : null
    }) as Site["versions"],
    texts: readTexts(rowOf(TEXTS_KEY)?.value),
  }
}

export async function loadGroup<G extends GroupName>(scope: Scope, group: G): Promise<SiteGroups[G]> {
  const [row] = await settingsOf(scope).listShopSettings({ key: keyOf(group) }, { take: 1 })
  return readGroup(group, row?.value)
}

/** Everything the store draws itself from, in the shape both sides have agreed on */
export const siteForStore = ({ groups, texts }: Site, pages: Pick<ContentPageRow, "slug" | "title" | "in_footer">[]) => ({
  brand: groups.brand,
  status: groups.status,
  announcement: announcementForStore(groups.announcement),
  contact: groups.contact,
  seo: groups.seo,
  menus: groups.menus,
  delivery: groups.delivery.promised,
  selling: groups.selling,
  home: groups.home,
  design: groups.design,
  texts,
  pages: pages.map(({ slug, title, in_footer }) => ({ slug, title, in_footer })),
})
