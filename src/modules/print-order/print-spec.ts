import {
  PRINT_METHODS,
  type DesignSide,
  type PrintFile,
  type PrintFilesReport,
  type PrintMethod,
  type ShirtType,
} from "@tshirt-platform/shared"
import type { Hold } from "../../lib/print-board/move"
import { parseGroupMember } from "@tshirt-platform/shared"
import { proofFileName } from "./file-names"
import { inkPosition, offSlot, type InkPosition } from "./placement"
import type { Place } from "./together"
import type { SharpenProblem } from "./drawn-pictures"
import { isDark, type PlanJob, type PrintPlan } from "./print-plan"
import { describeWarning, type SpecWarning, type WarningCode } from "./print-warnings"

/** 2.0: sizes and positions are those of the ink, not of the frame, and a print has several files */
export const SPEC_VERSION = "2.0"

export type JobForSpec = PlanJob & {
  id: string
  order_id: string
  quantity?: number | null
  garment_size?: string | null
  color_name?: string | null
  supplier_color_code?: string | null
  design_png_url: string
  design_json_url: string
  preview_url?: string | null
  notes?: string | null
  group?: unknown
}

export type SpecPrint = {
  side: DesignSide
  method: PrintMethod
  /** The method the order was placed for, when the admin picked another for this package */
  ordered_method: PrintMethod
  /** False when no print files could be made: `files` is then the customer's own file, neither cut nor mirrored */
  processed: boolean
  /** The files are mirror images already */
  mirrored: boolean
  white_underbase: boolean
  files: Array<Omit<PrintFile, "kind"> & { kind: PrintFile["kind"] | "original" }>
  dpi: number | null
  /** The ink itself; null when it has not been measured */
  print_size_mm: { width: number; height: number } | null
  placement: {
    /** Highest shoulder point; the top edge of a bag or panel */
    reference: "HPS"
    /** From the reference down to the top of the ink */
    top_offset_mm: number
    /** From the collar edge at the centre down to the top of the ink */
    below_collar_mm: number | null
    horizontal: "center"
    /** Middle of the ink to the right of the middle of the garment, looking at the printed side */
    horizontal_offset_mm: number
  } | null
  /** The area the customer could design in, which is larger than the print */
  frame: { width_mm: number; height_mm: number; artwork_px: { width: number; height: number } } | null
  ink_colors: PrintFilesReport["colors"]
}

export type PrintSpec = {
  spec_version: string
  order_no: string
  item_no: number
  /** Whose piece it is, when it was ordered as part of a group */
  group: Place["group"]
  /** One print file for several pieces of the order: garment.size and quantity are those of all of them */
  several: boolean
  job_id: string
  garment: {
    title: string | null
    type: ShirtType
    size: string | null
    color_name: string | null
    color_hex: string | null
    supplier_color_code: string | null
    quantity: number
  }
  prints: SpecPrint[]
  proof_file: string | null
  /** Things to confirm before printing */
  warnings: SpecWarning[]
}

export type SpecInput = {
  orderNo: string
  place: Place
  several?: boolean
  title: string | null
  job: JobForSpec
  plan: PrintPlan
  /** Null when the render service could not process the artwork */
  report: PrintFilesReport | null
  /** It could not because of the artwork itself, so trying again does not help */
  refused?: boolean
  /** What went wrong with the AI pictures in it */
  problems?: SharpenProblem[]
  hold?: Hold | null
  files: SpecPrint["files"]
  hasProof: boolean
}

function collectWarnings({ job, plan, report, refused, problems, hold, hasProof }: SpecInput, ink: InkPosition | null): SpecWarning[] {
  const found = new Map<WarningCode, number | null>()
  const add = (code: WarningCode, when: boolean, value: number | null = null) => {
    if (when && !found.has(code)) found.set(code, value)
  }

  add("order_canceled", hold === "canceled")
  add("unpaid", hold === "unpaid")
  const empty = report !== null && report.ink_mm === null
  add("empty", empty)
  // With nothing to print, its other measurements only distract
  for (const w of report?.warnings ?? []) add(w.code, !empty, w.value)
  add("no_placement", plan.placement === null)
  add(refused ? "artwork_refused" : "not_processed", report === null && plan.placement !== null)
  for (const problem of problems ?? []) add(problem, !empty)
  // Asked for here too, since the render service may not have looked at the file
  add("dark_garment", PRINT_METHODS[plan.method].lightClothOnly && plan.garmentHex !== null && isDark(plan.garmentHex))
  const slot = parseGroupMember(job.group)?.slots?.[plan.side]
  const off = ink && slot ? offSlot(ink, slot) : null
  add("off_slot", off !== null, off)
  add("no_collar", Boolean(report?.ink_mm) && plan.collarDropMm === null)
  add("no_size", !job.garment_size)
  add("no_color", !job.color_name)
  add("underbase_unknown", PRINT_METHODS[plan.method].whiteLayer && job.needs_underbase == null)
  add("no_proof", !hasProof)
  return [...found].map(([code, value]) => describeWarning(code, value, { ...plan, dpi: plan.placement?.dpi ?? null }))
}

export function buildPrintSpec(input: SpecInput): PrintSpec {
  const { job, plan, report } = input
  const { placement } = plan
  const processed = report !== null && input.files.every((f) => f.kind !== "original")
  const ink = placement && report?.ink_mm ? inkPosition(placement, report.ink_mm, plan.collarDropMm) : null

  return {
    spec_version: SPEC_VERSION,
    order_no: input.orderNo,
    item_no: input.place.item_no,
    group: input.place.group,
    several: input.several ?? false,
    job_id: job.id,
    garment: {
      title: input.title,
      type: plan.garmentType,
      size: job.garment_size ?? null,
      color_name: job.color_name ?? null,
      color_hex: plan.garmentHex,
      supplier_color_code: job.supplier_color_code ?? null,
      quantity: job.quantity && job.quantity > 0 ? job.quantity : 1,
    },
    prints: [
      {
        side: plan.side,
        method: plan.method,
        ordered_method: plan.orderedMethod,
        processed,
        mirrored: processed && PRINT_METHODS[plan.method].mirrored,
        white_underbase: plan.underbase,
        files: input.files,
        dpi: placement?.dpi ?? null,
        print_size_mm: ink && { width: ink.width_mm, height: ink.height_mm },
        placement: ink && {
          reference: "HPS",
          top_offset_mm: ink.top_offset_mm,
          below_collar_mm: ink.below_collar_mm,
          horizontal: "center",
          horizontal_offset_mm: ink.center_offset_mm,
        },
        frame: placement && {
          width_mm: placement.print_size_mm.width,
          height_mm: placement.print_size_mm.height,
          artwork_px: placement.artwork_px,
        },
        ink_colors: report?.colors ?? [],
      },
    ],
    proof_file: input.hasProof ? proofFileName(job) : null,
    warnings: collectWarnings(input, ink),
  }
}
