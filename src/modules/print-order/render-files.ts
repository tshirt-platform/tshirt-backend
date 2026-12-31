import { unzipSync, strFromU8 } from "fflate"
import { z } from "zod"
import type { PrintFilesReport, PrintFilesRequest } from "@tshirt-platform/shared"
import { renderHeaders, renderUrl } from "../../lib/render-service"

const TIMEOUT_MS = 120_000
const MAX_ZIP_BYTES = 300 * 1024 * 1024
/** Names go into the shop's zip, so nothing that could leave a folder or replace our own spec and work order */
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*\.(png|svg|pdf)$/

/** The renderer works, but not on this artwork */
export class ArtworkRefusedError extends Error {}
// Unreadable, too large, or something in the job out of range. 401 and 404 are ours to fix, not the customer's
const REFUSED = [400, 413, 422]

const mm = z.number().finite()
const hex = z.string().regex(/^#[0-9a-f]{6}$/i)
const reportSchema = z.object({
  ink_mm: z.object({ x: mm, y: mm, width: mm.positive(), height: mm.positive() }).nullable(),
  files: z.array(
    z.object({
      name: z.string().regex(SAFE_NAME),
      kind: z.enum(["artwork", "underbase", "plate", "cut", "composite"]),
      color_hex: hex.nullable(),
    })
  ),
  colors: z.array(z.object({ hex, share: z.number() })),
  warnings: z.array(
    z.object({
      code: z.enum(["empty", "thin_lines", "soft_edges", "too_many_colors", "dark_garment", "size_mismatch"]),
      value: z.number().nullable(),
    })
  ),
})

export type RenderedFiles = { report: PrintFilesReport; files: Record<string, Uint8Array> }
export type RenderFiles = (artwork: Uint8Array, job: PrintFilesRequest) => Promise<RenderedFiles>

/** Checks the answer as a whole: a package with some of its plates missing would be printed wrong */
export function readPrintFiles(zip: Uint8Array): RenderedFiles {
  const entries = unzipSync(zip)
  const raw = entries["report.json"]
  if (!raw) throw new Error("The render service sent no report.json")
  const report: PrintFilesReport = reportSchema.parse(JSON.parse(strFromU8(raw)))

  const files: Record<string, Uint8Array> = {}
  for (const { name } of report.files) {
    if (!entries[name]) throw new Error(`The render service announced ${name} but did not send it`)
    files[name] = entries[name]
  }
  return { report, files }
}

/** Has tshirt-render turn the customer's artwork into what the method needs; throws when it cannot */
export const requestPrintFiles: RenderFiles = async (artwork, job) => {
  const form = new FormData()
  form.set("artwork", new Blob([new Uint8Array(artwork)], { type: "image/png" }), "artwork.png")
  form.set("job", JSON.stringify(job))

  const res = await fetch(renderUrl("/print-files"), {
    method: "POST",
    headers: renderHeaders(),
    body: form,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) {
    const message = `The render service answered ${res.status}: ${(await res.text()).slice(0, 300)}`
    throw REFUSED.includes(res.status) ? new ArtworkRefusedError(message) : new Error(message)
  }
  if (Number(res.headers.get("content-length") ?? 0) > MAX_ZIP_BYTES) throw new Error("The print files are too large")
  return readPrintFiles(new Uint8Array(await res.arrayBuffer()))
}
