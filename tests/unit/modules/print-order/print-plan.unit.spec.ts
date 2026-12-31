import { inkPosition, parsePlacement } from "../../../../src/modules/print-order/placement"
import { planPrint } from "../../../../src/modules/print-order/print-plan"
import { job, newPlacement, oldPlacement, report, screenConfig } from "./fixtures"

const ink = report.ink_mm!

describe("parsePlacement", () => {
  it("keeps placements of both ages", () => {
    expect(parsePlacement(newPlacement)).toEqual(newPlacement)
    expect(parsePlacement(oldPlacement)).toMatchObject(oldPlacement)
  })

  it.each([
    null,
    "x",
    {},
    { ...oldPlacement, print_size_mm: { width: 0, height: 10 } },
    { ...oldPlacement, print_size_mm: { width: "350", height: 500 } },
    { ...oldPlacement, dpi: 1e9 },
    { ...oldPlacement, top_offset_mm: null },
  ])("refuses numbers a customer could have broken: %j", (raw) => expect(parsePlacement(raw)).toBeNull())

  it("drops an unusable extra and keeps the size", () => {
    const parsed = parsePlacement({ ...newPlacement, method: "laser", max_colors: -1 })
    expect(parsed).toMatchObject({ print_size_mm: { width: 350, height: 500 }, collar_drop_mm: 80 })
    expect(parsed?.method).toBeUndefined()
    expect(parsed?.max_colors).toBeUndefined()
  })
})

describe("inkPosition", () => {
  it("measures the ink, not the frame", () => {
    expect(inkPosition(oldPlacement, ink, 80)).toEqual({
      width_mm: 150, height_mm: 68, top_offset_mm: 140, below_collar_mm: 60, center_offset_mm: 0,
    })
  })

  it("adds the frame's own offset to where the ink lies in it", () => {
    const chest = { ...oldPlacement, print_size_mm: { width: 90, height: 90 }, horizontal_offset_mm: 100 }
    expect(inkPosition(chest, { x: 0, y: 0, width: 50, height: 50 }, null)).toMatchObject({
      center_offset_mm: 80, below_collar_mm: null, top_offset_mm: 120,
    })
  })
})

describe("planPrint", () => {
  it("uses what the order recorded", () => {
    expect(planPrint(job, screenConfig)).toMatchObject({
      method: "dtg", orderedMethod: "dtg", minLineMm: 0.7, maxColors: null, collarDropMm: 80, underbase: true,
    })
  })

  it("falls back to the product for an old order, then to DTF", () => {
    const old = { ...job, placement: oldPlacement }
    expect(planPrint(old, screenConfig)).toMatchObject({ method: "screen", minLineMm: 0.6, maxColors: 2, collarDropMm: 80 })
    expect(planPrint(old, null)).toMatchObject({ method: "dtf", collarDropMm: null, garmentType: "tshirt" })
    expect(planPrint({ ...old, side: "back" }, screenConfig).collarDropMm).toBe(25)
  })

  it("does not carry limits over to another method", () => {
    expect(planPrint(job, null, "vinyl")).toMatchObject({
      method: "vinyl", orderedMethod: "dtg", minLineMm: 1.5, maxColors: 3, underbase: false,
    })
    expect(planPrint(job, screenConfig, "screen")).toMatchObject({ minLineMm: 0.6, maxColors: 2, underbase: true })
  })

  it("asks for white only where the method has it and the cloth needs it", () => {
    expect(planPrint({ ...job, needs_underbase: false }, null).underbase).toBe(false)
    expect(planPrint(job, null, "sublimation").underbase).toBe(false)
    expect(planPrint({ ...job, needs_underbase: null }, null).underbase).toBe(true)
    expect(planPrint({ ...job, needs_underbase: null, color_hex: "#F4F4F0" }, null).underbase).toBe(false)
  })

  it("trusts neither a collar below the print nor a colour that is not one", () => {
    expect(planPrint({ ...job, placement: { ...oldPlacement, top_offset_mm: 50 } }, screenConfig).collarDropMm).toBeNull()
    expect(planPrint({ ...job, color_hex: `red"/><script>` }, null).garmentHex).toBeNull()
  })
})
