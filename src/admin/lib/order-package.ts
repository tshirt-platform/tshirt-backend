import { strToU8, unzip, Zip, ZipDeflate, ZipPassThrough, type Unzipped } from "fflate"
import { listCsv, summaryHtml, tagsHtml, type PrintedSide } from "../../lib/print-board/order-sheets"
import type { PrintSpec } from "../../modules/print-order/print-spec"
import { DOWNLOAD_ERRORS, saveBlob, type BoardJob, type BoardOrder } from "./print-board"
import { smallPicture } from "./small-picture"

/** One print file of an order, kept so that a download that broke off goes on where it stopped */
export interface PrintUnit extends PrintedSide {
  files: { path: string; bytes: Blob }[]
  processed: boolean
}
export type Finished = Map<string, PrintUnit>

const PICTURE = /\.(png|svg|pdf)$/
const unpack = (bytes: Uint8Array): Promise<Unzipped> =>
  new Promise((resolve, reject) => unzip(bytes, (error, files) => (error ? reject(error) : resolve(files))))
const blob = (bytes: Uint8Array): Blob => new Blob([new Uint8Array(bytes)])

/** The jobs to fetch: one for all pieces printed from the same file, none that were cancelled */
export function jobsToFetch(order: BoardOrder): BoardJob[] {
  const live = order.jobs.filter((j) => j.status !== "cancelled")
  return live.filter((j) => j.same_as === j.id || !live.some((other) => other.id === j.same_as))
}

/** Sorts the package of one print into the folders of the order's */
export async function readUnit(zip: Uint8Array, processed: boolean): Promise<PrintUnit> {
  const entries = await unpack(zip)
  const spec = JSON.parse(new TextDecoder().decode(entries["spec.json"])) as PrintSpec
  // Names are unique in an order, so all files can lie side by side for the shop's software
  const name = /^.+?-(front|back)/.exec(spec.prints[0].files[0].name)?.[0] ?? spec.job_id
  const proof = spec.proof_file ? entries[spec.proof_file] : undefined
  const files = Object.entries(entries).filter(([file]) => PICTURE.test(file) && file !== spec.proof_file)
    .map(([file, bytes]) => ({ path: `file-in/${file}`, bytes: blob(bytes) }))
  files.push({ path: `phieu/${name}.html`, bytes: blob(entries["workorder.html"]) })
  if (proof) files.push({ path: `mau/${name}.jpg`, bytes: blob(proof) })
  return { spec, files, processed, picture: proof ? await smallPicture(blob(proof)) : null }
}

async function fetchUnit(jobId: string): Promise<PrintUnit> {
  const res = await fetch(`/admin/print-orders/${jobId}/package?together=1`, { credentials: "include" })
  if (!res.ok) throw new Error(DOWNLOAD_ERRORS[res.status] ?? `Không tải được file in (${res.status}).`)
  return readUnit(new Uint8Array(await res.arrayBuffer()), res.headers.get("X-Package-Files") === "processed")
}

/** Written piece by piece into blobs, which a browser can keep on disk: thirty photos at print size do not fit in memory */
export async function zipOrder(order: BoardOrder, units: Finished): Promise<Blob> {
  const parts: Blob[] = []
  return new Promise((resolve, reject) => {
    const zip = new Zip((error, chunk, final) => {
      if (error) return reject(error)
      parts.push(blob(chunk))
      if (final) resolve(new Blob(parts, { type: "application/zip" }))
    })
    const add = (path: string, bytes: Uint8Array) => {
      const file = PICTURE.test(path) || path.endsWith(".jpg") ? new ZipPassThrough(path) : new ZipDeflate(path)
      zip.add(file)
      file.push(bytes, true)
    }
    const write = async () => {
      add("BANG-TONG.html", strToU8(summaryHtml(order, units)))
      add("TEM.html", strToU8(tagsHtml(order, units)))
      add("danh-sach.csv", strToU8(listCsv(order, units)))
      for (const unit of units.values()) {
        for (const { path, bytes } of unit.files) add(path, new Uint8Array(await bytes.arrayBuffer()))
      }
      zip.end()
    }
    write().catch(reject)
  })
}

/**
 * Everything to print an order, in one file. Each print takes the server some seconds, so they are asked for one after
 * the other, and the browser puts them together. Nothing is saved unless all of them are there: a missing piece would
 * only be noticed when the order is packed.
 */
export async function downloadOrder(
  order: BoardOrder, finished: Finished, onProgress: (done: number, all: number) => void
): Promise<{ warnings: number; unprocessed: number }> {
  const jobs = jobsToFetch(order)
  for (const job of jobs) {
    onProgress(jobs.filter((j) => finished.has(j.id)).length, jobs.length)
    if (!finished.has(job.id)) finished.set(job.id, await fetchUnit(job.id).catch(() => fetchUnit(job.id)))
  }
  onProgress(jobs.length, jobs.length)
  const units: Finished = new Map(jobs.flatMap((j): [string, PrintUnit][] => {
    const unit = finished.get(j.id)
    return unit ? [[j.same_as, unit]] : []
  }))
  saveBlob(await zipOrder(order, units), `order_${order.display_id}.zip`)
  const all = [...units.values()]
  return { warnings: all.filter((u) => u.spec.warnings.length > 0).length, unprocessed: all.filter((u) => !u.processed).length }
}
