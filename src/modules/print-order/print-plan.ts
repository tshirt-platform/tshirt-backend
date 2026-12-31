import {
  PRINT_METHODS,
  type DesignSide,
  type PrintConfigMeta,
  type PrintMethod,
  type PrintPlacement,
  type ShirtType,
} from "@tshirt-platform/shared"
import { parsePlacement } from "./placement"

/** What the order and its product add to a job; empty values when they are gone */
export type OrderContext = {
  orderNo: string
  title: string | null
  config: PrintConfigMeta | null
}

export type PlanJob = {
  side?: DesignSide | null
  color_hex?: string | null
  needs_underbase?: boolean | null
  /** As stored: a customer can influence it */
  placement?: unknown
}

export type PrintPlan = {
  side: DesignSide
  method: PrintMethod
  /** The method the order was placed for */
  orderedMethod: PrintMethod
  garmentType: ShirtType
  garmentHex: string | null
  placement: PrintPlacement | null
  underbase: boolean
  minLineMm: number
  maxColors: number | null
  collarDropMm: number | null
}

const HEX = /^#[0-9a-f]{6}$/i
const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** Off-white still counts: ink looks the same on it without a white layer */
const isWhite = (hex: string): boolean => Math.min(...channels(hex)) >= 0xee
export const isDark = (hex: string): boolean => {
  const [r, g, b] = channels(hex)
  return 0.299 * r + 0.587 * g + 0.114 * b < 128
}

/** Orders placed before products had a print setup carry no method: the product's applies, then DTF */
export function orderedMethod(placement: PrintPlacement | null, config: PrintConfigMeta | null): PrintMethod {
  return placement?.method ?? config?.print?.method ?? "dtf"
}

function collarDrop(placement: PrintPlacement | null, config: PrintConfigMeta | null, side: DesignSide): number | null {
  const fromProduct = config && (side === "front" ? config.neck_drop_front_cm : config.neck_drop_back_cm) * 10
  const drop = placement?.collar_drop_mm ?? fromProduct
  // A frame above its own collar means that the product was measured again since the order
  return drop == null || (placement && placement.top_offset_mm < drop) ? null : drop
}

export function planPrint(job: PlanJob, config: PrintConfigMeta | null, requested?: PrintMethod): PrintPlan {
  const side = job.side ?? "front"
  const placement = parsePlacement(job.placement)
  const ordered = orderedMethod(placement, config)
  const method = requested ?? ordered
  // Limits belong to a method, so those of the ordered one do not carry over to another
  const own = placement?.method === method ? placement : null
  const setup = config?.print?.method === method ? config.print : PRINT_METHODS[method].defaults
  const garmentHex = job.color_hex && HEX.test(job.color_hex) ? job.color_hex : null
  // Unknown counts as coloured: a white layer too many can be left out, a missing one cannot be added
  const needsWhite = job.needs_underbase ?? !(garmentHex && isWhite(garmentHex))

  return {
    side,
    method,
    orderedMethod: ordered,
    garmentType: placement?.garment_type ?? config?.shirt_type ?? "tshirt",
    garmentHex,
    placement,
    underbase: PRINT_METHODS[method].whiteLayer && needsWhite,
    minLineMm: own?.min_line_mm ?? setup.min_line_mm,
    maxColors: own?.max_colors !== undefined ? own.max_colors : setup.max_colors,
    collarDropMm: collarDrop(placement, config, side),
  }
}
