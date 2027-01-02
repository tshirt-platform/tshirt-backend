import { z } from "zod"
import { PRINT_METHOD_IDS, SHIRT_TYPES, type GroupSlot, type PrintFilesReport, type PrintPlacement } from "@tshirt-platform/shared"

// The ranges tshirt-render accepts: outside them there is no print to make
const MAX_MM = 2000
const size = (min: number, max: number) => z.object({ width: z.number().min(min).max(max), height: z.number().min(min).max(max) })
const offset = z.number().min(-MAX_MM).max(MAX_MM)

const placementSchema = z.object({
  side: z.enum(["front", "back"]),
  print_size_mm: size(10, MAX_MM),
  artwork_px: size(1, 40_000),
  dpi: z.number().min(72).max(1200),
  top_offset_mm: offset,
  horizontal_offset_mm: offset,
  // An unusable extra falls back to the product's setting; it does not cost the shop the print size
  method: z.enum(PRINT_METHOD_IDS as [PrintMethodId, ...PrintMethodId[]]).optional().catch(undefined),
  garment_type: z.enum(SHIRT_TYPES).optional().catch(undefined),
  collar_drop_mm: z.number().min(0).max(MAX_MM).optional().catch(undefined),
  min_line_mm: z.number().min(0).max(20).optional().catch(undefined),
  max_colors: z.number().int().min(1).max(100).nullable().optional().catch(undefined),
})
type PrintMethodId = (typeof PRINT_METHOD_IDS)[number]

/** Placements come from cart metadata a customer can edit; null when the numbers cannot be used */
export function parsePlacement(raw: unknown): PrintPlacement | null {
  const parsed = placementSchema.safeParse(raw)
  return parsed.success ? { ...parsed.data, reference: "HPS" } : null
}

export type InkPosition = {
  width_mm: number
  height_mm: number
  /** From the highest shoulder point down to the top of the ink */
  top_offset_mm: number
  /** From the collar edge (the top edge of a bag or panel); null when the collar's depth is not known */
  below_collar_mm: number | null
  /** Middle of the ink to the right of the middle of the garment, looking at the printed side */
  center_offset_mm: number
}

const round = (v: number): number => Math.round(v * 10) / 10 + 0

/** The frame is only the area a customer may design in; the shop needs where the ink itself lies */
export function inkPosition(
  placement: PrintPlacement,
  ink: NonNullable<PrintFilesReport["ink_mm"]>,
  collarDropMm: number | null
): InkPosition {
  const top = placement.top_offset_mm + ink.y
  return {
    width_mm: round(ink.width),
    height_mm: round(ink.height),
    top_offset_mm: round(top),
    below_collar_mm: collarDropMm === null ? null : round(top - collarDropMm),
    center_offset_mm: round(placement.horizontal_offset_mm + ink.x + ink.width / 2 - placement.print_size_mm.width / 2),
  }
}

/** As exact as a person with a ruler; the edge of a soft picture is no sharper than that */
const SLOT_TOLERANCE_MM = 2

/**
 * How far a print lies from where its group has it, in millimetres; null when it is right. The cart is made in the
 * browser, so this is the only place that looks at where the ink really is.
 */
export function offSlot(ink: InkPosition, slot: GroupSlot): number | null {
  const off = Math.max(
    ink.below_collar_mm === null ? 0 : Math.abs(ink.below_collar_mm - slot.top_mm),
    Math.abs(ink.center_offset_mm),
    ink.width_mm - slot.width_mm,
    ink.height_mm - slot.height_mm
  )
  return off > SLOT_TOLERANCE_MM ? round(off) : null
}
