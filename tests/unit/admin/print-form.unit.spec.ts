import { DEFAULT_PRINT_CONFIG_META, PRINT_METHODS, parsePrintConfig, type PrintConfigMeta, type PrintSetup } from "@tshirt-platform/shared"
import {
  configToSave, copyPrint, currentSetup, errorsOf, formError, measurementsOf, startConfig, switchMethod, switchType, unusualQuality,
} from "../../../src/admin/lib/print-form"
import { configured } from "../../../src/admin/lib/print-products"
import { offsetText } from "../../../src/admin/lib/shirt-type"

const plain: PrintConfigMeta = structuredClone(DEFAULT_PRINT_CONFIG_META)
const setup: PrintSetup = currentSetup(plain)
const withFrame = (front: Partial<NonNullable<PrintSetup["frames"]["front"]>>, over: Partial<PrintSetup> = {}): PrintConfigMeta => ({
  ...plain,
  print: { ...setup, ...over, frames: { front: { ...setup.frames.front!, ...front } } },
})

describe("opening the form", () => {
  it("starts a new bag as a bag: its size, no collar", () => {
    const bag = startConfig(null, "tote", ["Một cỡ"])
    expect(bag).toMatchObject({ shirt_type: "tote", neck_drop_front_cm: 0, neck_drop_back_cm: 0 })
    expect(bag.size_chart).toEqual([{ size: "Một cỡ", shoulder: 35, chest: 70, length: 40 }])
  })

  it("starts a new shirt with the sizes it is sold in", () => {
    expect(startConfig(null, "polo", ["S", "XL"]).size_chart.map((r) => r.size)).toEqual(["S", "XL"])
    expect(startConfig(null, "tshirt", []).size_chart).toEqual(DEFAULT_PRINT_CONFIG_META.size_chart)
  })

  it("keeps what is stored, but no collar on a bag", () => {
    const stored = { ...withFrame({}), shirt_type: "polo" as const }
    expect(startConfig(stored, "tshirt", ["S"])).toEqual(stored)
    expect(startConfig({ ...stored, shirt_type: "tote" }, "tshirt", []).neck_drop_front_cm).toBe(0)
  })
})

describe("numbers that cannot be right", () => {
  it("are named for what they are", () => {
    expect(formError(withFrame({}, { min_line_mm: 25 }))).toContain("Chất lượng in")
    expect(formError({ ...plain, neck_drop_front_cm: -1 })).toContain("cổ áo")
  })
})

describe("changing the print method", () => {
  it("moves the usual numbers along and says so", () => {
    const { setup: next, moved } = switchMethod(setup, "vinyl")
    expect(next).toMatchObject({ method: "vinyl", min_line_mm: 1.5, max_colors: 3 })
    expect(moved).toEqual(["nét mảnh nhất 0,5 mm → 1,5 mm", "số màu tối đa không giới hạn → 3 màu"])
  })

  it("keeps what someone typed, and shows how it differs", () => {
    const { setup: next } = switchMethod({ ...setup, min_line_mm: 0.8 }, "vinyl")
    expect(next.min_line_mm).toBe(0.8)
    expect(unusualQuality(next)).toEqual(["nét mảnh nhất 1,5 mm"])
    expect(unusualQuality({ ...next, ...PRINT_METHODS.vinyl.defaults })).toEqual([])
  })
})

describe("changing the type of product", () => {
  it("asks a bag for its size and keeps the frames where they were", () => {
    const set = withFrame({})
    const bag = switchType(set, "tote", ["Một cỡ"], null)
    expect(bag.size_chart).toEqual([{ size: "Một cỡ", shoulder: 35, chest: 70, length: 40 }])
    expect(bag.neck_drop_front_cm).toBe(0)
    expect(bag.print).toEqual(set.print)
    expect(formError(bag)).toContain("chưa vừa")
  })

  it("gives the shirt back its measurements, or usual ones", () => {
    const own = { ...plain, size_chart: [{ size: "S", shoulder: 40, chest: 90, length: 66 }] }
    const bag = switchType(own, "tote", ["S"], null)
    expect(switchType(bag, "hoodie", ["S"], measurementsOf(own)).size_chart).toEqual(own.size_chart)
    const fresh = switchType(bag, "tshirt", ["M", "Lạ"], null)
    expect(fresh.size_chart.map((r) => [r.size, r.chest])).toEqual([["M", 100], ["Lạ", 96]])
    expect(fresh.neck_drop_front_cm).toBe(8)
  })

  it("keeps the measurements between two kinds of shirt", () => {
    expect(switchType(plain, "hoodie", [], null)).toEqual({ ...plain, shirt_type: "hoodie" })
  })
})

describe("what stops a save", () => {
  it("lets an untouched product through without giving it a setup", () => {
    expect(formError(plain)).toBeNull()
    expect(configToSave(plain)).not.toHaveProperty("print")
  })

  it("puts each message under the number to change", () => {
    expect(errorsOf(withFrame({ width_mm: 500 }), "front").width).toBe("Rộng hơn thân áo (size S, nhỏ nhất). Tối đa 48 cm.")
    expect(errorsOf(withFrame({ width_mm: 200, offset_x_mm: 200 }), "front").offset).toContain("tối đa 14 cm")
    expect(errorsOf(withFrame({ height_mm: 590 }), "front").height).toContain("tối đa 56 cm")
    expect(errorsOf(withFrame({ top_mm: 595 }), "front").top).toContain("kéo khung lên")
    expect(errorsOf(withFrame({ width_mm: 10 }), "front").width).toContain("ít nhất 2 cm")
    expect(errorsOf(withFrame({}, { dpi: 600 }), "front").side).toContain("xuống 380 DPI")
  })

  it("names the part of the page that is wrong", () => {
    expect(formError({ ...plain, print: { ...setup, frames: {} } })).toBe("Cần bật ít nhất một mặt in")
    expect(formError(withFrame({}, { dpi: 72 }))).toContain("Chất lượng in")
    expect(formError(withFrame({ width_mm: 500 }))).toContain("mặt trước")
    expect(formError({ ...plain, size_chart: [{ size: "S", shoulder: 20, chest: 60, length: 25 }] })).toContain("Khung tự động")
    expect(formError({ ...plain, size_chart: [] })).not.toBeNull()
  })
})

describe("copying and saving", () => {
  it("copies the print alone, or with the measurements", () => {
    const from: PrintConfigMeta = { ...withFrame({ width_mm: 150 }), shirt_type: "hoodie", neck_drop_front_cm: 11 }
    const print = copyPrint(plain, from, false)
    expect(print).toEqual({ ...plain, print: from.print })
    expect(print.print).not.toBe(from.print)
    expect(copyPrint(plain, from, true)).toMatchObject({ shirt_type: "hoodie", neck_drop_front_cm: 11, colors: plain.colors })
  })

  it("lists only other products that have a setup of their own", () => {
    const row = (id: string, print_config: unknown) => ({ id, title: id, metadata: { print_config } })
    const rows = [row("self", withFrame({})), row("a", withFrame({})), row("b", plain), { id: "c", title: "c", metadata: null }]
    expect(configured(rows, "self").map((p) => p.id)).toEqual(["a"])
  })

  it("takes photos of people off a bag", () => {
    const mockups = { front: ["a"], back: [] }
    expect(configToSave({ ...plain, mockups }).mockups).toEqual({ front: ["a"] })
    const bag = configToSave({ ...switchType(plain, "tote", [], null), mockups })
    expect(bag.mockups).toEqual({})
    expect(parsePrintConfig(bag)).not.toBeNull()
  })
})

it("tells the wearer's left from the picture's", () => {
  expect(offsetText(100, "front", true)).toBe("Lệch sang phải hình, bên trái người mặc")
  expect(offsetText(100, "back", true)).toBe("Lệch sang phải hình, bên phải người mặc")
  expect(offsetText(-10, "front", false)).toBe("Lệch sang trái hình")
  expect(offsetText(0, "front", true)).toBe("Chính giữa")
})
