import { DEFAULT_PRINT_CONFIG_META } from "@tshirt-platform/shared"
import { isSold, missingColors, rowFor, shaded, soldColors } from "../../../src/admin/lib/fabric-colors"
import { formError, startConfig } from "../../../src/admin/lib/print-form"

const values = (...names: string[]) => names.map((value) => ({ value }))

describe("the colours a product is sold in", () => {
  it.each(["Color", "colour", "Màu", "màu sắc", "Màu vải ", "Màu".normalize("NFD")])("are read from the option %s", (title) => {
    expect(soldColors([{ title: "Size", values: values("S") }, { title, values: values("Đen") }])).toEqual(["Đen"])
  })

  it("are unknown without such an option", () => {
    expect(soldColors([{ title: "Size", values: values("S") }])).toBeNull()
    expect(missingColors(null, [])).toEqual([])
    expect(isSold(null, "Đen")).toBe(true)
  })

  it("are compared with the rows whatever the capitals", () => {
    const rows = [rowFor("đen"), rowFor("Navy")]
    expect(missingColors(["Đen", "Rêu"], rows)).toEqual(["Rêu"])
    expect(rows.map((r) => isSold(["Đen", "Rêu"], r.name))).toEqual([true, false])
  })
})

describe("a new row", () => {
  it("has the usual shade of a usual colour, and none for another", () => {
    expect(rowFor("Navy").hex).toBe("#1F2A44")
    expect(rowFor("Rêu").hex).toBe("")
  })

  it("learns from its first shade whether the cloth is dark, and keeps what the shop says later", () => {
    const moss = shaded(rowFor("Rêu"), "#3B4A2A")
    expect(moss).toMatchObject({ is_dark: true, needs_underbase: true })
    expect(shaded(rowFor("Trắng ngà mới"), "#FAFAF7")).toMatchObject({ is_dark: false, needs_underbase: false })
    expect(shaded({ ...moss, is_dark: false }, "#000000").is_dark).toBe(false)
  })
})

describe("a product without a print setup", () => {
  it("opens with its own colours and cannot be saved before each has a shade", () => {
    const config = startConfig(null, "tshirt", ["S"], ["Đen", "Rêu"])
    expect(config.colors.map((c) => c.name)).toEqual(["Đen", "Rêu"])
    expect(formError(config)).toContain("Rêu")
    expect(formError({ ...config, colors: config.colors.map((c) => shaded(c, c.hex || "#3B4A2A")) })).toBeNull()
    expect(startConfig(null, "tshirt", ["S"], null).colors).toEqual(DEFAULT_PRINT_CONFIG_META.colors)
  })
})
