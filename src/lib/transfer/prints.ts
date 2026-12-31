import type { Scope } from "./deps"

interface JobStore {
  listPrintJobs(filters: { order_id: string[] }, config: { select: string[]; take: number }): Promise<{ order_id: string; status: string }[]>
}

/** Which of these orders had every one of their prints cancelled, so that nothing of them will be made */
export async function printsCancelled(scope: Scope, orderIds: string[]): Promise<Set<string>> {
  if (orderIds.length === 0) return new Set()
  const store = scope.resolve("printOrder") as unknown as JobStore
  const jobs = await store.listPrintJobs({ order_id: orderIds }, { select: ["id", "order_id", "status"], take: 100_000 })
  const live = new Set(jobs.filter((j) => j.status !== "cancelled").map((j) => j.order_id))
  return new Set(jobs.map((j) => j.order_id).filter((id) => !live.has(id)))
}
