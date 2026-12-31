import {
  DEFAULT_PRINT_CONFIG_META,
  garmentDrawing,
  isFlatPanel,
  panelRow,
  toGarmentMeasurements,
  type GarmentMeasurements,
  type PrintConfigMeta,
} from "@tshirt-platform/shared"
import { cm } from "./html"
import type { PrintPlan } from "./print-plan"
import type { PrintSpec } from "./print-spec"

export type PlacementDrawing = {
  svg: string
  /** False when the garment's own measurements are not known */
  toScale: boolean
}

/** Closer to the middle than this is the middle, for a person with a ruler */
export const CENTER_TOLERANCE_MM = 2

// Black with a white edge: the only lines that show on every colour of cloth
const INK = "#111"

/** The ordered size when the product still lists it; otherwise a typical garment */
function measurements(spec: PrintSpec, plan: PrintPlan, config: PrintConfigMeta | null): { garment: GarmentMeasurements; own: boolean } {
  const row = config?.size_chart.find((r) => r.size === spec.garment.size)
  const typical = isFlatPanel(plan.garmentType)
    ? { ...DEFAULT_PRINT_CONFIG_META, size_chart: [panelRow("", 38, 42)], neck_drop_front_cm: 0, neck_drop_back_cm: 0 }
    : DEFAULT_PRINT_CONFIG_META
  const base = toGarmentMeasurements(config && row ? { ...config, size_chart: [row] } : typical)
  const drop = plan.collarDropMm === null ? {} : { neckDropFrontCm: plan.collarDropMm / 10, neckDropBackCm: plan.collarDropMm / 10 }
  return { garment: { ...base, ...drop, shirtType: plan.garmentType }, own: row !== undefined }
}

/** The garment lying flat with the print on it, and the distances to measure. Null when the print was not measured */
export function drawPlacement(spec: PrintSpec, plan: PrintPlan, config: PrintConfigMeta | null): PlacementDrawing | null {
  const { print_size_mm: size, placement } = spec.prints[0]
  if (!size || !placement) return null

  const { garment, own } = measurements(spec, plan, config)
  const { cloth, seams, bounds } = garmentDrawing(garment, plan.side)
  const font = Math.max(bounds.width, bounds.height) / 24
  const line = font / 14

  const x = placement.horizontal_offset_mm
  const [left, right] = [x - size.width / 2, x + size.width / 2]
  const top = placement.top_offset_mm
  const bottom = top + size.height
  const from = top - (placement.below_collar_mm ?? top)

  const label = (lx: number, ly: number, text: string, anchor: "start" | "middle") => {
    const width = text.length * font * 0.55 + font * 0.5
    return (
      `<rect x="${anchor === "middle" ? lx - width / 2 : lx - font * 0.25}" y="${ly - font * 0.72}" width="${width}" height="${font * 1.44}" rx="${font * 0.2}" fill="#fff" stroke="${INK}" stroke-width="${line}"/>` +
      `<text x="${lx}" y="${ly + font * 0.35}" text-anchor="${anchor}" font-size="${font}" font-weight="700" fill="#111">${text}</text>`
    )
  }
  // Two tips do not fit on a short distance, and drawn over each other they cannot be read
  const tips = (length: number) => (length < line * 32 ? "" : 'marker-start="url(#tip)" marker-end="url(#tip)"')
  const arrow = (x1: number, y1: number, x2: number, y2: number) =>
    `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff" stroke-width="${line * 5}"/>` +
    `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${INK}" stroke-width="${line * 2}" ${tips(Math.abs(x2 - x1) + Math.abs(y2 - y1))}/>`
  const guide = (d: string) =>
    `<path d="${d}" stroke="#fff" stroke-width="${line * 2.5}"/>` +
    `<path d="${d}" stroke="${INK}" stroke-width="${line}" stroke-dasharray="${line * 5} ${line * 4}"/>`

  const widthY = bottom + font * 0.9
  const offCentre = Math.abs(x) >= CENTER_TOLERANCE_MM
  const offsetY = widthY + font * 2.6
  const pad = font * 1.2
  const lowest = Math.max(bounds.top + bounds.height, (offCentre ? offsetY : widthY) + font * 1.8)
  const box = [bounds.left - pad, bounds.top - pad, bounds.width + pad * 2, lowest - bounds.top + pad * 2]

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map((v) => Math.round(v)).join(" ")}" fill="none" font-family="inherit">
<defs><marker id="tip" viewBox="-2 -2 14 14" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${INK}" stroke="#fff" stroke-width="3" paint-order="stroke"/></marker></defs>
${cloth.map((d) => `<path d="${d}" fill="${plan.garmentHex ?? "#eeeeea"}" stroke="#777" stroke-width="${line * 1.5}" stroke-linejoin="round"/>`).join("")}
${seams.map((d) => `<path d="${d}" stroke="#888" stroke-width="${line}"/>`).join("")}
${guide(`M0 ${from}V${bounds.top + bounds.height}`)}${offCentre ? guide(`M0 ${from}H${x}`) : ""}
<rect x="${left}" y="${top}" width="${size.width}" height="${size.height}" fill="#ffd84d" stroke="${INK}" stroke-width="${line * 2}"/>
${arrow(x, from, x, top)}${label(x + font * 0.9, (from + top) / 2, cm(top - from), "start")}
${arrow(left, widthY, right, widthY)}${label(x, widthY + font * 0.9, cm(size.width), "middle")}
${offCentre ? arrow(0, offsetY, x, offsetY) + label(x / 2, offsetY + font * 1.1, cm(Math.abs(x)), "middle") : ""}
</svg>`
  return { svg, toScale: own }
}
