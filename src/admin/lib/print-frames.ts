import {
  HOODIE_POCKET_TOP,
  PRINT_METHODS,
  derivePrintArea,
  isFlatPanel,
  printSetupProblems,
  suggestFrame,
  type DesignSide,
  type GarmentMeasurements,
  type PrintFrame,
  type PrintSetup,
} from "@tshirt-platform/shared"

export const SIDES: readonly DesignSide[] = ["front", "back"]
export const MIN_FRAME_MM = 20
/** A mouse or finger moves in half centimetres, and settles on the middle when it comes this close */
const DRAG_STEP_MM = 5
const SNAP_MM = 12
/** The buttons of a polo as garmentDrawing draws them */
const PLACKET = { halfWidth: 16, length: 140 }

export type Corner = { x: -1 | 1; y: -1 | 1 }
type Step = { step: number; snap: number }
export const BY_HAND: Step = { step: DRAG_STEP_MM, snap: SNAP_MM }
export const BY_KEY: Step = { step: 1, snap: 0 }

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)))
const round = (v: number, step: number) => Math.round(v / step) * step + 0

/** The smallest size lying flat: what every frame has to fit on */
export function smallestBody(garment: GarmentMeasurements): { widthMm: number; lengthMm: number } {
  return {
    widthMm: Math.min(...garment.sizeChart.map((r) => r.chest)) * 5,
    lengthMm: Math.min(...garment.sizeChart.map((r) => r.length)) * 10,
  }
}

export const collarDropMm = (g: GarmentMeasurements, side: DesignSide): number =>
  (side === "front" ? g.neckDropFrontCm : g.neckDropBackCm) * 10

/** The same garment cut down to its largest size */
export function largestSize(garment: GarmentMeasurements): GarmentMeasurements {
  const max = (key: "shoulder" | "chest" | "length") => Math.max(...garment.sizeChart.map((r) => r[key]))
  return { ...garment, sizeChart: [{ size: "max", shoulder: max("shoulder"), chest: max("chest"), length: max("length") }] }
}

export function clampFrame(g: GarmentMeasurements, side: DesignSide, frame: PrintFrame): PrintFrame {
  const { widthMm, lengthMm } = smallestBody(g)
  const room = lengthMm - collarDropMm(g, side)
  const width_mm = clamp(frame.width_mm, MIN_FRAME_MM, Math.floor(widthMm))
  const height_mm = clamp(frame.height_mm, MIN_FRAME_MM, Math.floor(room))
  const aside = (widthMm - width_mm) / 2
  return {
    width_mm,
    height_mm,
    top_mm: clamp(frame.top_mm, 0, room - height_mm),
    offset_x_mm: clamp(frame.offset_x_mm, -aside, aside) + 0,
  }
}

export function moveFrame(
  g: GarmentMeasurements, side: DesignSide, start: PrintFrame, dx: number, dy: number, { step, snap }: Step
): PrintFrame {
  const aside = round(start.offset_x_mm + dx, step)
  return clampFrame(g, side, {
    ...start,
    top_mm: round(start.top_mm + dy, step),
    offset_x_mm: Math.abs(aside) < snap ? 0 : aside,
  })
}

/** A frame in the middle grows to both sides and stays there; any other keeps its opposite corner */
export function resizeFrame(
  g: GarmentMeasurements, side: DesignSide, start: PrintFrame, corner: Corner, dx: number, dy: number, { step }: Step
): PrintFrame {
  const { widthMm, lengthMm } = smallestBody(g)
  const centred = start.offset_x_mm === 0
  const fixedX = start.offset_x_mm - (corner.x * start.width_mm) / 2
  const widest = centred ? widthMm : widthMm / 2 - corner.x * fixedX
  const width_mm = clamp(round(start.width_mm + corner.x * dx * (centred ? 2 : 1), step), MIN_FRAME_MM, Math.floor(widest))

  const bottom = start.top_mm + start.height_mm
  const top_mm = corner.y === 1 ? start.top_mm : clamp(round(start.top_mm + dy, step), 0, bottom - MIN_FRAME_MM)
  const room = lengthMm - collarDropMm(g, side) - start.top_mm
  const height_mm = corner.y === 1 ? clamp(round(start.height_mm + dy, step), MIN_FRAME_MM, Math.floor(room)) : bottom - top_mm
  return { width_mm, height_mm, top_mm, offset_x_mm: centred ? 0 : fixedX + (corner.x * width_mm) / 2 }
}

/** What products without a setup of their own are printed with today */
export function automaticSetup(garment: GarmentMeasurements): PrintSetup {
  const frames: PrintSetup["frames"] = {}
  for (const side of SIDES) {
    try {
      const a = derivePrintArea({ ...garment, print: undefined }, side)
      frames[side] = {
        width_mm: Math.floor(a.widthMm),
        height_mm: Math.floor(a.heightMm),
        top_mm: Math.round(a.topOffsetMm - collarDropMm(garment, side)),
        offset_x_mm: 0,
      }
    } catch {
      // Too small a garment for the automatic frame: the side is shown as not printed
    }
  }
  return { method: "dtf", ...PRINT_METHODS.dtf.defaults, frames }
}

/** A frame for a side that is switched on, whatever the measurements */
export const startingFrame = (g: GarmentMeasurements, side: DesignSide): PrintFrame =>
  clampFrame(g, side, suggestFrame(g, side) ?? { width_mm: 150, height_mm: 150, top_mm: 40, offset_x_mm: 0 })

/** Something sewn on the front that the frame lies over: it prints badly, but a shop may know how */
export function obstacle(g: GarmentMeasurements, side: DesignSide, frame: PrintFrame): "pocket" | "placket" | null {
  if (side !== "front") return null
  const drop = collarDropMm(g, side)
  if (g.shirtType === "hoodie" && drop + frame.top_mm + frame.height_mm > smallestBody(g).lengthMm * HOODIE_POCKET_TOP) return "pocket"
  const nearest = Math.abs(frame.offset_x_mm) - frame.width_mm / 2
  if (g.shirtType === "polo" && frame.top_mm < PLACKET.length && nearest < PLACKET.halfWidth) return "placket"
  return null
}

export type Preset = { label: string; frame: PrintFrame }

/** The usual places for a print on this product; only those that fit its smallest size */
export function framePresets(g: GarmentMeasurements, side: DesignSide): Preset[] {
  const { widthMm, lengthMm } = smallestBody(g)
  const big = suggestFrame(g, side)
  const share = (part: number, most: number) => Math.min(most, round(widthMm * part, 10))
  const middle = (width_mm: number, height_mm: number, top_mm: number): PrintFrame => ({ width_mm, height_mm, top_mm, offset_x_mm: 0 })
  const all: { label: string; frame: PrintFrame | null }[] = []

  if (isFlatPanel(g.shirtType)) {
    const logo = share(0.4, 150)
    all.push({ label: "Khung lớn", frame: big }, { label: "Logo ở giữa", frame: middle(logo, logo, round((lengthMm - logo) / 2, 5)) })
  } else if (side === "front") {
    // The chest logo is what shared suggests for a polo
    all.push({ label: "Logo ngực trái", frame: suggestFrame({ ...g, shirtType: "polo" }, "front") })
    all.push({ label: "Giữa ngực", frame: middle(share(0.6, 280), 200, 60) })
    if (g.shirtType !== "polo") all.push({ label: "Khung lớn", frame: big })
  } else {
    all.push({ label: "Ngang vai", frame: middle(share(0.6, 280), 100, 40) }, { label: "Full lưng", frame: big })
  }
  return all.filter((p): p is Preset => {
    if (!p.frame || obstacle(g, side, p.frame)) return false
    return printSetupProblems(g, { ...automaticSetup(g), frames: { [side]: p.frame } }).length === 0
  })
}

export const sameFrame = (a: PrintFrame, b: PrintFrame): boolean =>
  a.width_mm === b.width_mm && a.height_mm === b.height_mm && a.top_mm === b.top_mm && a.offset_x_mm === b.offset_x_mm
