import { parseGroupMember, type GroupMember, type PrintJobStatus } from "@tshirt-platform/shared"
import { itemNumber, type JobRef, type NamedJob } from "./file-names"

/** A job with what decides whether another one can be printed from the same file */
export type OrderJob = JobRef & NamedJob & {
  status?: PrintJobStatus | null
  quantity?: number | null
  color_hex?: string | null
  needs_underbase?: boolean | null
  placement?: unknown
  design_png_url?: string | null
  group?: unknown
}

/** Where a piece stands in its order: item 3 by itself, or piece 2 of 4 in group 1 */
export type Place = {
  item_no: number
  group: (Pick<GroupMember, "kind" | "label" | "no" | "member" | "print_name" | "print_number"> & {
    /** Groups of an order are counted from 1, in the order they were placed */
    group_no: number
    /** The highest place in the group; a cancelled piece leaves a gap, and the others keep their numbers */
    of: number
  }) | null
}

const time = (j: JobRef): number => (j.created_at ? new Date(j.created_at).getTime() : 0)
const inOrder = <T extends JobRef>(jobs: T[]): T[] => [...jobs].sort((a, b) => time(a) - time(b) || a.id.localeCompare(b.id))

/** Every job of the order has to be among `jobs`, cancelled ones too: otherwise the numbers would move */
export function placeOf(jobs: OrderJob[], job: OrderJob): Place {
  const item_no = itemNumber(jobs, job)
  const own = parseGroupMember(job.group)
  if (!own) return { item_no, group: null }
  const members = inOrder(jobs).flatMap((j) => parseGroupMember(j.group) ?? [])
  const ids = [...new Set(members.map((m) => m.id))]
  const { kind, label, no, member, print_name, print_number } = own
  const of = Math.max(no, ...members.filter((m) => m.id === own.id).map((m) => m.no))
  return { item_no, group: { kind, label, no, member, print_name, print_number, group_no: ids.indexOf(own.id) + 1 || 1, of } }
}

/** The same picture at the same size on the same cloth: one file serves them all. A name of its own is another picture */
const printKey = (job: OrderJob): string =>
  JSON.stringify([job.design_png_url, job.side ?? "front", job.color_hex, job.color_name, job.needs_underbase, job.placement ?? null])

/** The jobs printed from the same file as this one, itself included; only those still to be printed or already printed */
export function printedTogether<T extends OrderJob>(jobs: T[], job: T): T[] {
  if (job.status === "cancelled") return [job]
  const key = printKey(job)
  // The lowest place first: the file is named after it. Jobs of one order are made at about the same moment
  const place = (j: T): number => parseGroupMember(j.group)?.no ?? 0
  return inOrder(jobs).sort((a, b) => place(a) - place(b)).filter((j) => j.id === job.id || (j.status !== "cancelled" && printKey(j) === key))
}

/** For each job the first one printed from the same file */
export function firstOfEach(jobs: OrderJob[]): Map<string, string> {
  return new Map(jobs.map((j) => [j.id, printedTogether(jobs, j)[0].id]))
}

/** "S ×2, M ×5": what one work order for several sizes says */
export function sizesText(jobs: Pick<OrderJob, "garment_size" | "quantity">[]): string | null {
  const counts = new Map<string, number>()
  for (const j of jobs) {
    const size = j.garment_size || "chưa rõ"
    counts.set(size, (counts.get(size) ?? 0) + (j.quantity ?? 1))
  }
  if (counts.size <= 1) return jobs[0]?.garment_size ?? null
  return [...counts].map(([size, n]) => `${size} ×${n}`).join(", ")
}
