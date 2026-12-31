import {
  DEFAULT_PRINT_CONFIG_META,
  SHIRT_TYPES,
  derivePrintArea,
  panelRow,
  printSetupProblems,
  suggestPrintSetup,
  toGarmentMeasurements,
  type GarmentMeasurements,
  type PrintFrame,
  type ShirtType,
} from "@tshirt-platform/shared"
import { BY_HAND, BY_KEY, automaticSetup, framePresets, moveFrame, obstacle, resizeFrame } from "../../../src/admin/lib/print-frames"

const shirt = (shirtType: ShirtType): GarmentMeasurements => ({ ...toGarmentMeasurements(DEFAULT_PRINT_CONFIG_META), shirtType })
const tote: GarmentMeasurements = { shirtType: "tote", sizeChart: [panelRow("Một cỡ", 35, 40)], neckDropFrontCm: 0, neckDropBackCm: 0 }
const tee = shirt("tshirt")
const frame: PrintFrame = { width_mm: 200, height_mm: 200, top_mm: 60, offset_x_mm: 0 }
const fits = (g: GarmentMeasurements, f: PrintFrame) =>
  printSetupProblems(g, { ...suggestPrintSetup(g), frames: { front: f } }).length === 0

describe("moving a frame", () => {
  it("settles on the middle by hand, but not by key", () => {
    expect(moveFrame(tee, "front", { ...frame, offset_x_mm: 40 }, -31, 0, BY_HAND).offset_x_mm).toBe(0)
    expect(moveFrame(tee, "front", frame, 1, 0, BY_KEY).offset_x_mm).toBe(1)
  })

  it("never leaves the smallest size, however far it is pulled", () => {
    for (const g of [tee, tote]) {
      for (const [dx, dy] of [[9999, 9999], [-9999, -9999], [9999, -9999]]) {
        expect(fits(g, moveFrame(g, "front", frame, dx, dy, BY_HAND))).toBe(true)
      }
    }
  })
})

describe("resizing a frame", () => {
  it("keeps a centred frame centred", () => {
    const next = resizeFrame(tee, "front", frame, { x: 1, y: 1 }, 20, 30, BY_HAND)
    expect(next).toEqual({ width_mm: 240, height_mm: 230, top_mm: 60, offset_x_mm: 0 })
  })

  it("keeps the opposite corner of any other frame", () => {
    const logo: PrintFrame = { width_mm: 90, height_mm: 90, top_mm: 60, offset_x_mm: 100 }
    const next = resizeFrame(tee, "front", logo, { x: -1, y: -1 }, -20, -10, BY_HAND)
    expect(next.offset_x_mm + next.width_mm / 2).toBe(145)
    expect(next.top_mm + next.height_mm).toBe(150)
    expect(next).toMatchObject({ width_mm: 110, height_mm: 100 })
  })

  it("stays on the garment and above the smallest frame", () => {
    for (const x of [-1, 1] as const) for (const y of [-1, 1] as const) for (const d of [-9999, 9999]) {
      for (const start of [frame, { ...frame, width_mm: 90, offset_x_mm: 100 }]) {
        const next = resizeFrame(tee, "front", start, { x, y }, d, d, BY_HAND)
        expect(next.width_mm).toBeGreaterThanOrEqual(20)
        expect(next.height_mm).toBeGreaterThanOrEqual(20)
        expect(fits(tee, next)).toBe(true)
      }
    }
  })
})

describe("frames offered to the admin", () => {
  it("shows a product without a setup exactly what it is printed with today", () => {
    for (const type of SHIRT_TYPES) {
      const g = type === "tote" || type === "other" ? { ...tote, shirtType: type } : shirt(type)
      for (const side of ["front", "back"] as const) {
        const area = derivePrintArea(g, side)
        const f = automaticSetup(g).frames[side]!
        expect(area.widthMm - f.width_mm).toBeLessThan(1)
        expect(area.heightMm - f.height_mm).toBeLessThan(1)
      }
    }
  })

  it("offers only places that fit and are free of pockets and buttons", () => {
    for (const type of SHIRT_TYPES) {
      const g = type === "tote" || type === "other" ? { ...tote, shirtType: type } : shirt(type)
      for (const side of ["front", "back"] as const) {
        const presets = framePresets(g, side)
        expect(presets.length).toBeGreaterThan(0)
        for (const p of presets) {
          expect(fits(g, p.frame) || side === "back").toBe(true)
          expect(obstacle(g, side, p.frame)).toBeNull()
        }
      }
    }
    expect(framePresets(shirt("polo"), "front").map((p) => p.label)).toEqual(["Logo ngực trái"])
  })

  it("notices a hoodie's pocket and a polo's buttons", () => {
    const large: PrintFrame = { width_mm: 260, height_mm: 380, top_mm: 50, offset_x_mm: 0 }
    expect(obstacle(shirt("hoodie"), "front", large)).toBe("pocket")
    expect(obstacle(shirt("polo"), "front", large)).toBe("placket")
    expect(obstacle(shirt("polo"), "back", large)).toBeNull()
    expect(obstacle(tee, "front", large)).toBeNull()
  })
})
