import { DEFAULT_PRINT_CONFIG_META } from "@tshirt-platform/shared"
import { groupSchema } from "../../../../src/api/admin/site/validators"
import { homeShirts } from "../../../../src/admin/lib/home-shirts"
import { TEMPLATE_FONTS } from "../../../../src/lib/design-templates/lines"
import { DESIGN_DEFAULTS as D, everyFont } from "../../../../src/lib/site/design-defaults"
import { readGroup } from "../../../../src/lib/site/load"

const problem = (change: object): string | null => {
  const r = groupSchema("design").safeParse({ value: { ...D, ...change }, version: null })
  return r.success ? null : r.error.issues[0].message
}
const off = D.fonts.map((f) => ({ ...f, on: false }))

describe("design settings", () => {
  it("starts with what the editor offered before", () => {
    expect(D.inks.map((i) => `${i.name} ${i.hex}`)).toEqual(["Trắng #ffffff", "Đen #141414", "Đỏ #c8102e", "Cam #f26b1d", "Vàng #ffc917", "Xanh lá #00a878", "Xanh dương #1d4f91", "Hồng #ff5fa8"])
    expect(D.fonts.map((f) => f.name)).toEqual([...TEMPLATE_FONTS])
    expect(D).toMatchObject({ default_font: "Áp phích", product_id: null, home_colors: 7 })
    expect(problem({})).toBeNull()
  })

  it.each<[string, object, RegExp]>([
    ["no ink", { inks: [] }, /ít nhất một màu chữ/],
    ["25 inks", { inks: Array.from({ length: 25 }, (_, i) => ({ name: `m${i}`, hex: `#0000${(16 + i).toString(16)}` })) }, /tối đa 24/],
    ["the same ink twice", { inks: [{ name: "A", hex: "#FF0000" }, { name: "B", hex: "#ff0000" }] }, /trùng mã/],
    ["two inks of one name", { inks: [{ name: "Đỏ", hex: "#ff0000" }, { name: "đỏ", hex: "#ee0000" }] }, /trùng tên/],
    ["an ink without a name", { inks: [{ name: " ", hex: "#ff0000" }] }, /Thiếu tên màu chữ/],
    ["a bad hex", { inks: [{ name: "A", hex: "red" }] }, /#rrggbb/],
    ["no font", { fonts: off }, /ít nhất một phông/],
    ["a font nobody has", { fonts: [{ id: "Comic", name: "Comic", on: true }] }, /không có trong danh sách/],
    ["a font twice", { fonts: [D.fonts[0], D.fonts[0]] }, /bị lặp/],
    ["a default that is off", { fonts: [{ ...off[0] }, D.fonts[1]] }, /Phông mặc định/],
    ["a strange product", { product_id: "../x" }, /trang chủ không hợp lệ/],
    ["no colours", { home_colors: 0 }, /từ 1 đến 12/],
    ["an unknown field", { extra: 1 }, /trường lạ/],
  ])("refuses %s", (_, change, message) => expect(problem(change)).toMatch(message))

  it("accepts a shop's own choice", () => {
    expect(problem({ inks: [{ name: "Nhũ bạc", hex: "#C0C0C0" }], fonts: [{ id: "Cọ", name: "Bút lông", on: true }], default_font: "Cọ", product_id: "prod_01ABC", home_colors: 12 })).toBeNull()
  })

  it("fills in what a stored group lacks, and lists fonts added since as switched off", () => {
    expect(readGroup("design", { home_colors: 3 })).toEqual({ ...D, home_colors: 3 })
    const all = everyFont([{ id: "Cọ", name: "Bút lông", on: true }])
    expect(all).toHaveLength(TEMPLATE_FONTS.length)
    expect(all[0].name).toBe("Bút lông")
    expect(all.slice(1).every((f) => !f.on)).toBe(true)
  })

  it("offers only T-shirts with a print setup for the home page", () => {
    const product = (id: string, print_config: unknown) => ({ id, title: id, metadata: { print_config } })
    const tee = DEFAULT_PRINT_CONFIG_META
    expect(homeShirts([product("none", undefined), product("hoodie", { ...tee, shirt_type: "hoodie" }), product("tee", tee)])).toEqual([{ id: "tee", title: "tee" }])
  })
})
