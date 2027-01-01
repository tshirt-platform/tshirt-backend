import type { SiteGroups, SiteView } from "./site"

export type Place = { href: string; label: string }

const FIXED: Place[] = [
  { href: "/", label: "Trang chủ" },
  { href: "/products", label: "Trang sản phẩm" },
  { href: "/orders", label: "Trang tra cứu đơn" },
  { href: "/cart", label: "Giỏ hàng" },
]

/** Parts of the home page the store gives an address. The same names as in its src/lib/site/links.ts */
const ANCHORS: Partial<Record<SiteGroups["home"]["sections"][number]["type"], Place>> = {
  products: { href: "/#san-pham", label: "Trang chủ: sản phẩm" },
  templates: { href: "/#mau", label: "Trang chủ: mẫu có sẵn" },
  process: { href: "/#cach-in", label: "Trang chủ: quy trình in" },
  prices: { href: "/#gia", label: "Trang chủ: bảng giá" },
  questions: { href: "/#faq", label: "Trang chủ: hỏi đáp" },
}

/** Everywhere in the store a link can lead to. The store leaves out links to a hidden part or a draft by itself */
export function placesOf({ groups, pages }: Pick<SiteView, "groups" | "pages">): Place[] {
  const parts = groups.home.sections.flatMap((s): Place[] => {
    const place = s.type === "custom" ? { href: `/#${s.id}`, label: `Trang chủ: ${s.title || "phần tự thêm"}` } : ANCHORS[s.type]
    return place ? [{ ...place, label: s.visible ? place.label : `${place.label} (đang ẩn)` }] : []
  })
  return [...FIXED, ...pages.map((p) => ({ href: `/trang/${p.slug}`, label: `Trang: ${p.title}${p.published ? "" : " (nháp)"}` })), ...parts]
}
