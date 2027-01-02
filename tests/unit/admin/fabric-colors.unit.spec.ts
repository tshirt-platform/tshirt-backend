import { DEFAULT_PRINT_CONFIG_META, type GarmentColor } from "@tshirt-platform/shared"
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

  const through = (start: GarmentColor, ...hexes: string[]) => hexes.reduce((row, hex) => shaded(start, row, hex), start)

  it("goes by the shade an edit ends with, not by those on the way", () => {
    expect(through(rowFor("Be"), "#202020", "#808080", "#FFFFFF")).toMatchObject({ hex: "#FFFFFF", is_dark: false, needs_underbase: false })
    expect(through(rowFor("Rêu"), "#FAFAFA", "#3B4A2A")).toMatchObject({ is_dark: true, needs_underbase: true })
    expect(through(rowFor("Rêu"), "#", "#3B4A2", "#3B4A2A")).toMatchObject({ is_dark: true, needs_underbase: true })
  })

  it("leaves alone what the shop said about the cloth itself", () => {
    const cream = { name: "Kem", hex: "#E6DCC6", is_dark: false, needs_underbase: false }
    expect(through(cream, "#E6DCC", "#E6DCC8")).toEqual({ ...cream, hex: "#E6DCC8" })
  })
})

describe("a product without a print setup", () => {
  it("opens with its own colours and cannot be saved before each has a shade", () => {
    const config = startConfig(null, "tshirt", ["S"], ["Đen", "Rêu"])
    expect(config.colors.map((c) => c.name)).toEqual(["Đen", "Rêu"])
    expect(formError(config)).toContain("Rêu")
    expect(formError({ ...config, colors: config.colors.map((c) => shaded(c, c, c.hex || "#3B4A2A")) })).toBeNull()
    expect(startConfig(null, "tshirt", ["S"], null).colors).toEqual(DEFAULT_PRINT_CONFIG_META.colors)
  })
})
