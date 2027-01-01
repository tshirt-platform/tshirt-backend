import { contrastProblems } from "../../../../src/lib/site/contrast"
import { contrast } from "../../../../src/lib/site/derive-colors"
import { SITE_DEFAULTS } from "../../../../src/lib/site/defaults"
import { GROUP_NAMES, GROUPS, isGroup, type GroupName } from "../../../../src/lib/site/groups"
import { readGroup, readTexts } from "../../../../src/lib/site/load"
import { closedRefusal } from "../../../../src/lib/site/opening"
import { groupSchema } from "../../../../src/api/admin/site/validators"

const problem = (group: GroupName, value: unknown): string | null => {
  const r = groupSchema(group).safeParse({ value, version: null })
  return r.success ? null : r.error.issues[0].message
}
const { brand, contact, home, menus, delivery } = SITE_DEFAULTS
const custom = { id: "custom-ab12", type: "custom", visible: true, title: "Lớp", body: "", image_url: null, button_label: "", button_href: "" }
const withSection = (s: object) => ({ sections: [...home.sections, { ...custom, ...s }] })

describe("site settings", () => {
  it("accepts what a shop starts with, unchanged", () => {
    for (const group of GROUP_NAMES) expect(GROUPS[group].parse(SITE_DEFAULTS[group])).toEqual(SITE_DEFAULTS[group])
  })

  it("knows its groups by name only", () => {
    expect(isGroup("brand")).toBe(true)
    expect(isGroup("toString")).toBe(false)
    expect(isGroup("__proto__")).toBe(false)
  })

  it.each<[GroupName, unknown]>([
    ["brand", { ...brand, colors: { ...brand.colors, ink: "red" } }],
    ["brand", { ...brand, heading_font: "comic-sans" }],
    ["brand", { ...brand, logo_url: "https://a.vn/logo.svg" }],
    ["brand", { ...brand, name: " " }],
    ["brand", { ...brand, extra: 1 }],
    ["contact", { ...contact, facebook: "javascript:alert(1)" }],
    ["contact", { ...contact, zalo: "https://evil.example" }],
    ["contact", { ...contact, phone: "gọi tôi" }],
    ["menus", { ...menus, header: [{ label: "x", href: "javascript:alert(1)" }] }],
    ["menus", { ...menus, header: Array(9).fill({ label: "x", href: "/" }) }],
    ["delivery", { promised: { min_days: 5, max_days: 3 } }],
    ["delivery", { promised: { min_days: 0, max_days: 0 } }],
    ["selling", { max_quantity: 0, per_page: 12 }],
    ["selling", { max_quantity: 10, per_page: 2.5 }],
    ["home", { sections: home.sections.slice(1) }],
    ["home", { sections: [...home.sections, home.sections[0]] }],
    ["home", withSection({ id: "hero2" })],
    ["home", withSection({ title: "" })],
    ["home", withSection({ button_label: "Xem" })],
    ["home", withSection({ body: "[a](javascript:x)" })],
  ])("refuses a bad %s", (group, value) => expect(problem(group, value)).toBeTruthy())

  it("accepts a section the shop added, and no promise about delivery", () => {
    expect(problem("home", withSection({}))).toBeNull()
    expect(problem("delivery", { promised: null })).toBeNull()
    expect(delivery.promised).not.toBeNull()
  })

  it("fills in what a stored group lacks, and falls back when it makes no sense", () => {
    expect(readGroup("status", { open: false })).toEqual({ open: false, notice: "" })
    expect(readGroup("seo", { title: "", description: "" })).toEqual(SITE_DEFAULTS.seo)
    expect(readGroup("seo", { title: "A", description: "" })).toEqual({ title: "A", description: "" })
    expect(readGroup("home", null)).toEqual(home)
    expect(readTexts({ a: "x", b: 3 })).toEqual({ a: "x" })
  })
})

describe("contrast", () => {
  it("measures and warns", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21)
    expect(contrastProblems(brand.colors)).toEqual([])
    expect(contrastProblems({ ...brand.colors, accent: brand.colors.ink }).map((p) => p.on)).toEqual(["accent"])
  })
})

describe("a closed shop", () => {
  it("takes no order, and says when it opens again", () => {
    expect(closedRefusal({}, { open: true, notice: "x" })).toBeNull()
    expect(closedRefusal({}, { open: false, notice: "Mở lại ngày 5/1." })).toMatchObject({
      code: "shop_closed", message: expect.stringMatching(/tạm ngừng nhận đơn.*Mở lại ngày 5\/1\.$/), values: { notice: "Mở lại ngày 5/1." },
    })
  })

  it("still gives back an order that was placed before", () => expect(closedRefusal({ completed_at: new Date() }, { open: false, notice: "" })).toBeNull())
})
