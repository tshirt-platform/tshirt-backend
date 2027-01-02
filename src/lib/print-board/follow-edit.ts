import type { Scope } from "../transfer/deps"
import { boardDeps, listAllJobs, type PrintJobStore } from "./load"
import type { JobDetail } from "./view"

/** As far as a job can be changed without anything having been printed */
const NOT_PRINTED = ["pending", "proof_approved"]

type Job = JobDetail & { quantity?: number | null; notes?: string | null }
export type JobChange = { ids: string[]; data: { status?: "cancelled"; quantity?: number; notes?: string } }

const MARK = "Đơn đã được sửa"
const noteOf = (quantity: number): string =>
  quantity > 0 ? `${MARK} sau khi bắt đầu in: món này còn ${quantity} cái.` : `${MARK} sau khi bắt đầu in: món này đã bỏ khỏi đơn.`
const REPLACED = `${MARK}: món này đã bỏ khỏi đơn, món thay vào chưa có thiết kế. Hãy hỏi khách trước khi in.`

/** The notes of a job with this one in place of what an earlier edit said */
function notesWith(job: Job, note: string | null): JobChange[] {
  const others = (job.notes ? job.notes.split("\n") : []).filter((line) => !line.startsWith(MARK))
  const notes = [...others, ...(note ? [note] : [])].join("\n")
  return notes === (job.notes ?? "") ? [] : [{ ids: [job.id], data: { notes } }]
}

/** What to change so that the shop prints what the order says now. `ordered` holds the pieces of every line that is left */
export function changesAfterEdit(jobs: Job[], ordered: ReadonlyMap<string, number>): JobChange[] {
  const piecesOf = (job: Job): number | null => (job.order_item_id ? (ordered.get(job.order_item_id) ?? 0) : null)
  const goes = (job: Job) => NOT_PRINTED.includes(job.status) && piecesOf(job) === 0
  // An order without a live job counts as cancelled, for the customer's emails and money too. One that still has
  // something in it is not: a line an admin put in has no design, and so no job
  const keepsOne = jobs.some((job) => job.status !== "cancelled" && !goes(job)) || ![...ordered.values()].some((n) => n > 0)

  return jobs.flatMap((job): JobChange[] => {
    const quantity = piecesOf(job)
    if (quantity === null || ![...NOT_PRINTED, "processing"].includes(job.status)) return []
    if (goes(job)) return keepsOne ? [{ ids: [job.id], data: { status: "cancelled" } }] : notesWith(job, REPLACED)
    const same = quantity === (job.quantity ?? 1)
    if (job.status === "processing") return notesWith(job, same ? null : noteOf(quantity))
    return [...(same ? [] : [{ ids: [job.id], data: { quantity } }]), ...notesWith(job, null)]
  })
}

/** Medusa changes the lines and the money of an edited order and knows nothing of print jobs */
export async function followEdit(scope: Scope, orderId: string): Promise<void> {
  const store = boardDeps(scope).store as PrintJobStore
  const jobs = (await listAllJobs(store, { order_id: orderId })) as Job[]
  if (jobs.length === 0) return
  const { data } = await scope.resolve("query").graph({
    entity: "order", fields: ["id", "items.id", "items.quantity", "items.detail.quantity"], filters: { id: orderId },
  })
  const order = data[0] as unknown as { items?: ({ id: string; quantity?: unknown; detail?: { quantity?: unknown } | null } | null)[] | null } | undefined
  if (!order) return
  const ordered = new Map((order.items ?? []).flatMap((i): [string, number][] => (i ? [[i.id, Number(i.quantity ?? i.detail?.quantity ?? 0)]] : [])))
  for (const { ids, data: change } of changesAfterEdit(jobs, ordered)) {
    // Asked for again: a job somebody has just begun to print keeps going
    const status = change.notes === undefined ? NOT_PRINTED : [...NOT_PRINTED, "processing"]
    await store.updatePrintJobs({ selector: { id: ids, status }, data: change })
  }
}
