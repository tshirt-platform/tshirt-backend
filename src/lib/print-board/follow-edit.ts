import type { Scope } from "../transfer/deps"
import { boardDeps, listAllJobs, type PrintJobStore } from "./load"
import type { JobDetail } from "./view"

/** As far as a job can be changed without anything having been printed */
const NOT_PRINTED = ["pending", "proof_approved"]

type Job = JobDetail & { quantity?: number | null; notes?: string | null }
export type JobChange = { ids: string[]; data: { status?: "cancelled"; quantity?: number; notes?: string } }

const noteOf = (quantity: number): string =>
  quantity > 0 ? `Đơn đã được sửa sau khi bắt đầu in: món này còn ${quantity} cái.` : "Đơn đã được sửa sau khi bắt đầu in: món này đã bỏ khỏi đơn."

/** What to change so that the shop prints what the order says now. `ordered` holds the pieces of every line that is left */
export function changesAfterEdit(jobs: Job[], ordered: ReadonlyMap<string, number>): JobChange[] {
  return jobs.flatMap((job): JobChange[] => {
    if (!job.order_item_id || !["pending", "proof_approved", "processing"].includes(job.status)) return []
    const quantity = ordered.get(job.order_item_id) ?? 0
    if (quantity === (job.quantity ?? 1)) return []
    if (NOT_PRINTED.includes(job.status)) return [{ ids: [job.id], data: quantity > 0 ? { quantity } : { status: "cancelled" } }]
    const note = noteOf(quantity)
    return job.notes?.includes(note) ? [] : [{ ids: [job.id], data: { notes: [job.notes, note].filter(Boolean).join("\n") } }]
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
    const status = change.notes === undefined ? NOT_PRINTED : ["processing"]
    await store.updatePrintJobs({ selector: { id: ids, status }, data: change })
  }
}
