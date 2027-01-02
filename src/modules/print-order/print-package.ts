import { strToU8, zipSync } from "fflate"
import type { PrintMethod } from "@tshirt-platform/shared"
import type { Hold } from "../../lib/print-board/move"
import { fileToken, printName, proofFileName } from "./file-names"
import { sharpenDrawn, type Sharpen } from "./drawn-pictures"
import { planPrint, type OrderContext, type PrintPlan } from "./print-plan"
import type { Place } from "./together"
import { buildPrintSpec, type JobForSpec, type SpecPrint } from "./print-spec"
import { ArtworkRefusedError, type RenderedFiles, type RenderFiles } from "./render-files"
import { drawPlacement } from "./work-order-drawing"
import { buildWorkOrderHtml } from "./work-order"

export type PrintPackage = {
  fileName: string
  bytes: Uint8Array
  warningCount: number
  /** False when the package holds the customer's file as it was uploaded */
  processed: boolean
}

type Logger = { warn(message: string): void }

type PackageInput = {
  context: OrderContext
  place: Place
  /** When it is printed together with others, `job` has the pieces and the sizes of all of them */
  job: JobForSpec
  several?: boolean
  /** Print another way than the order says */
  method?: PrintMethod
  /** Why it must not be printed yet, or at all */
  hold?: Hold | null
  fetchFile: (url: string) => Promise<Uint8Array>
  renderFiles: RenderFiles
  sharpen: Sharpen
  logger?: Logger
}

type Rendering = { rendered: RenderedFiles | null; refused: boolean }

/** Nothing when the files cannot be made; the package then goes out with the customer's own file and says so */
async function render(input: PackageInput, plan: PrintPlan, artwork: Uint8Array, name: string): Promise<Rendering> {
  // Without a recorded size there is nothing to scale to
  if (!plan.placement) return { rendered: null, refused: false }
  try {
    const rendered = await input.renderFiles(artwork, {
      method: plan.method,
      dpi: plan.placement.dpi,
      frame_mm: plan.placement.print_size_mm,
      garment_hex: plan.garmentHex,
      underbase: plan.underbase,
      min_line_mm: plan.minLineMm,
      max_colors: plan.maxColors,
      name,
    })
    return { rendered, refused: false }
  } catch (error) {
    input.logger?.warn(`Print files for job ${input.job.id} not made: ${error instanceof Error ? error.message : String(error)}`)
    return { rendered: null, refused: error instanceof ArtworkRefusedError }
  }
}

/** A missing proof is worth a warning, not a blocked package */
async function fetchProof({ job, fetchFile, logger }: PackageInput): Promise<Uint8Array | null> {
  if (!job.preview_url) return null
  try {
    return await fetchFile(job.preview_url)
  } catch (error) {
    logger?.warn(`Proof of job ${job.id} not downloaded: ${error instanceof Error ? error.message : String(error)}`)
    return null
  }
}

/**
 * Everything a print shop needs for one printed side: the files its method takes, a proof to
 * compare against, a machine-readable spec and a work order for the person at the press.
 */
export async function buildPrintPackage(input: PackageInput): Promise<PrintPackage> {
  const { context, place, job } = input
  const plan = planPrint(job, context.config, input.method)
  const name = printName(context.orderNo, place, job, input.several)

  // The artwork is the deliverable, so failing to get it fails the package
  const [uploaded, proof] = await Promise.all([input.fetchFile(job.design_png_url), fetchProof(input)])
  const { artwork, problems } = await sharpenDrawn(
    uploaded, () => input.fetchFile(job.design_json_url), input.sharpen, (why) => input.logger?.warn(`Job ${job.id}: ${why}`)
  )
  const { rendered, refused } = await render(input, plan, artwork, name)

  const original = `${name}-original.png`
  const useOriginal = !rendered || rendered.report.files.length === 0
  const listed: SpecPrint["files"] = useOriginal
    ? [{ name: original, kind: "original", color_hex: null }]
    : rendered.report.files
  const spec = buildPrintSpec({
    orderNo: context.orderNo,
    place,
    several: input.several,
    title: context.title,
    job,
    plan,
    report: rendered?.report ?? null,
    refused,
    problems,
    hold: input.hold,
    files: listed,
    hasProof: proof !== null,
  })

  // Pictures are already compressed, so they are stored as they are
  const files: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {
    "workorder.html": strToU8(
      buildWorkOrderHtml({ spec, proof, drawing: drawPlacement(spec, plan, context.config), notes: job.notes })
    ),
    "spec.json": strToU8(JSON.stringify(spec, null, 2)),
  }
  for (const [file, bytes] of Object.entries(useOriginal ? { [original]: artwork } : rendered.files)) {
    files[file] = file.endsWith(".png") ? [bytes, { level: 0 }] : bytes
  }
  if (proof) files[proofFileName(job)] = [proof, { level: 0 }]

  return {
    fileName: `order_${fileToken(context.orderNo) || "ORDER"}-${place.group ? `n${place.group.group_no}-${place.group.no}` : `item${place.item_no}`}-${plan.side}-${plan.method}.zip`,
    bytes: zipSync(files),
    warningCount: spec.warnings.length,
    processed: !useOriginal,
  }
}
