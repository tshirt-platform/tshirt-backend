import type { SiteGroups } from "./groups"

type Contact = SiteGroups["contact"]
type Delivery = SiteGroups["delivery"]["promised"]
export type PageFacts = { name: string; contact: Contact; delivery: Delivery }

/** Contact details may hold characters that mean something in markdown */
const plain = (text: string): string => text.replace(/[\\`*_[\]<>#|~]/g, "\\$&")
const link = (text: string, href: string): string => `[${plain(text)}](${href.replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"))})`
const social = (url: string): string => (url ? link(url.replace(/^https:\/\/(www\.)?|\/$/g, ""), url) : "")
const digits = (phone: string): string => phone.replace(/[^\d+]/g, "")

/** What a page may ask for. The value is markdown, and empty while the shop has not filled it in */
const FACTS: { name: string; label: string; of: (f: PageFacts) => string }[] = [
  { name: "ten_cua_hang", label: "Tên cửa hàng", of: (f) => plain(f.name) },
  { name: "dien_thoai", label: "Số điện thoại", of: ({ contact: c }) => (c.phone ? link(c.phone, `tel:${digits(c.phone)}`) : "") },
  { name: "email", label: "Email", of: ({ contact: c }) => (c.email ? link(c.email, `mailto:${c.email}`) : "") },
  {
    name: "zalo", label: "Zalo",
    of: ({ contact: c }) => (!c.zalo || c.zalo.startsWith("https://") ? social(c.zalo) : link(c.zalo, `https://zalo.me/${digits(c.zalo).replace("+", "")}`)),
  },
  { name: "facebook", label: "Facebook", of: (f) => social(f.contact.facebook) },
  { name: "instagram", label: "Instagram", of: (f) => social(f.contact.instagram) },
  { name: "tiktok", label: "TikTok", of: (f) => social(f.contact.tiktok) },
  { name: "dia_chi", label: "Địa chỉ", of: (f) => plain(f.contact.address) },
  { name: "gio_lam_viec", label: "Giờ làm việc", of: (f) => plain(f.contact.hours) },
  { name: "cong_ty", label: "Tên công ty", of: (f) => plain(f.contact.company) },
  { name: "ma_so_thue", label: "Mã số thuế", of: (f) => plain(f.contact.tax_code) },
  {
    name: "ngay_giao", label: "Số ngày giao hàng",
    of: ({ delivery: d }) => (!d ? "" : d.min_days === d.max_days ? `${d.max_days} ngày làm việc` : `${d.min_days}-${d.max_days} ngày làm việc`),
  },
]
export const PAGE_PLACEHOLDERS = FACTS.map(({ name, label }) => ({ name, label }))

const HEADING = /^#{1,6}\s/

/**
 * Fills in `{dien_thoai}` and the like. A line that asks for something the shop has not filled in is left out, and
 * so is a heading when nothing under it is left. Braces around anything else stay as they are.
 */
export function fillPlaceholders(body: string, facts: PageFacts): string {
  const values = new Map(FACTS.map((f) => [f.name, f.of(facts)]))
  const kept: string[] = []
  /** Where the current heading is in `kept`, while nothing but dropped lines followed it */
  let bare: { at: number; dropped: boolean } | null = null
  const closeHeading = () => {
    if (bare?.dropped) kept.splice(bare.at)
    bare = null
  }
  for (const line of body.split("\n")) {
    const asked = [...line.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1])
    if (asked.some((name) => values.get(name) === "")) {
      if (bare) bare.dropped = true
      continue
    }
    if (HEADING.test(line)) {
      closeHeading()
      bare = { at: kept.length, dropped: false }
    } else if (line.trim()) bare = null
    kept.push(line.replace(/\{([a-z_]+)\}/g, (whole, name: string) => values.get(name) ?? whole))
  }
  closeHeading()
  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim()
}
