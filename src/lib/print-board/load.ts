import type { PrintJobStatus } from "@tshirt-platform/shared"
import type { Scope } from "../transfer/deps"
import { ORDER_MONEY_FIELDS } from "../transfer/order-payment"
import { countByStatus, groupByOrder, planMove, type BoardStatus, type JobRow, type OrderGroup, type StatusCounts } from "./board"
import { paymentBoard, type PaymentBoard } from "./payments"
import { matchesSearch } from "./search"
import { toBoardOrder, type BoardOrder, type JobDetail, type OrderRow } from "./view"

export interface PrintJobStore {
  listPrintJobs(
    filters: object,
    config: { select?: string[]; skip?: number; take: number; order?: Record<string, "ASC" | "DESC"> }
  ): Promise<JobDetail[]>
  updatePrintJobs(input: { selector: object; data: object }): Promise<unknown>
}

export interface OrderQuery {
  graph(input: { entity: "order"; fields: string[]; filters: object; pagination: { skip: number; take: number } }): Promise<{ data: unknown[] }>
}

export interface BoardDeps {
  store: PrintJobStore
  query: OrderQuery
  payments: PaymentBoard
}

export const boardDeps = (scope: Scope): BoardDeps => ({
  store: scope.resolve("printOrder") as unknown as PrintJobStore,
  query: scope.resolve("query") as unknown as OrderQuery,
  payments: paymentBoard(scope),
})

const BATCH = 500

const SEARCH_FIELDS = [
  "id", "display_id", "email",
  "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone",
]
const CARD_FIELDS = [
  ...SEARCH_FIELDS, ...ORDER_MONEY_FIELDS, "created_at",
  // items.quantity comes back only when the line's detail is requested with it
  "items.id", "items.title", "items.quantity", "items.detail.quantity", "items.metadata", "items.product.metadata",
  "shipping_address.address_1", "shipping_address.address_2", "shipping_address.city", "shipping_address.province",
  "payment_collections.captured_amount", "payment_collections.refunded_amount",
]

async function listAllJobs(store: PrintJobStore, filters: object, select?: string[]): Promise<JobDetail[]> {
  const jobs: JobDetail[] = []
  for (;;) {
    const batch = await store.listPrintJobs(filters, { select, skip: jobs.length, take: BATCH, order: { id: "ASC" } })
    jobs.push(...batch)
    if (batch.length < BATCH) return jobs
  }
}

async function fetchOrders(query: OrderQuery, ids: string[], fields: string[]): Promise<Map<string, OrderRow>> {
  const orders = new Map<string, OrderRow>()
  for (let i = 0; i < ids.length; i += BATCH) {
    const id = ids.slice(i, i + BATCH)
    const { data } = await query.graph({ entity: "order", fields, filters: { id }, pagination: { skip: 0, take: id.length } })
    for (const order of data as OrderRow[]) orders.set(order.id, order)
  }
  return orders
}

export interface BoardQuery {
  status?: BoardStatus
  q?: string
  offset: number
  limit: number
}

export interface BoardPage {
  orders: BoardOrder[]
  count: number
  counts: StatusCounts
  offset: number
  limit: number
}

/**
 * An order's status depends on all its jobs, so every job's status is read (a few short
 * columns) and only the visible page is loaded in full. The counts follow the search.
 */
export async function loadBoard(deps: BoardDeps, { status, q, offset, limit }: BoardQuery): Promise<BoardPage> {
  const { store, query } = deps
  const [rows, waiting] = await Promise.all([
    listAllJobs(store, {}, ["id", "order_id", "status", "tracking_number"]) as Promise<JobRow[]>, waitingOrders(deps),
  ])
  let groups: OrderGroup[] = groupByOrder(rows, waiting)

  if (q) {
    const found = await fetchOrders(query, groups.map((g) => g.orderId), SEARCH_FIELDS)
    groups = groups.filter((g) => {
      const order = found.get(g.orderId)
      return order !== undefined && matchesSearch(q, order, g.jobs)
    })
  }

  const counts = countByStatus(groups)
  const matching = status ? groups.filter((g) => g.status === status) : groups
  const orders = await loadOrders(deps, matching.slice(offset, offset + limit).map((g) => g.orderId))
  return { orders, count: matching.length, counts, offset, limit }
}

/** A cancelled order waits for nothing, and Medusa does not tell the payment record that it was cancelled */
async function waitingOrders({ query, payments }: BoardDeps): Promise<Set<string>> {
  const orders = await fetchOrders(query, await payments.waitingOrderIds(), ["id", "status"])
  return new Set([...orders.values()].filter((o) => o.status !== "canceled").map((o) => o.id))
}

async function loadOrders({ store, query, payments }: BoardDeps, ids: string[]): Promise<BoardOrder[]> {
  if (ids.length === 0) return []
  const [orders, jobs] = await Promise.all([
    fetchOrders(query, ids, CARD_FIELDS),
    listAllJobs(store, { order_id: ids }),
  ])
  const paid = await payments.of([...orders.values()])
  return ids.flatMap((id) => {
    const order = orders.get(id)
    return order ? [toBoardOrder(order, jobs.filter((j) => j.order_id === id), paid.get(id) ?? null)] : []
  })
}

/** Null when the order does not exist; an order without print jobs comes back with an empty list */
export async function loadBoardOrder(deps: BoardDeps, orderId: string): Promise<BoardOrder | null> {
  return (await loadOrders(deps, [orderId]))[0] ?? null
}

export type MoveResult = { ok: true } | { ok: false; code: 400 | 404; message: string }

const UNPAID = "Đơn này chưa nhận đủ tiền chuyển khoản nên chưa in được. Nếu tiền đã về, bấm “Đã nhận được tiền”."

/** Why the order may not be printed yet, or null. Print jobs changed one at a time ask this too */
export async function unpaidReason({ query, payments }: Pick<BoardDeps, "query" | "payments">, orderId: string): Promise<string | null> {
  const orders = await fetchOrders(query, [orderId], ORDER_MONEY_FIELDS)
  return (await payments.of([...orders.values()])).get(orderId)?.waiting ? UNPAID : null
}

export async function moveOrder(
  deps: BoardDeps,
  orderId: string,
  change: { status: PrintJobStatus; tracking_number?: string; notes?: string }
): Promise<MoveResult> {
  const { store } = deps
  const jobs = await listAllJobs(store, { order_id: orderId })
  if (jobs.length === 0) return { ok: false, code: 404, message: "Đơn này không có bản in nào." }

  const plan = planMove(jobs, change.status)
  if ("error" in plan) return { ok: false, code: 400, message: plan.error }
  const unpaid = change.status === "cancelled" ? null : await unpaidReason(deps, orderId)
  if (unpaid) return { ok: false, code: 400, message: unpaid }

  // A single call, so the jobs change together or not at all. The status read above is asked for again,
  // so a job another admin has just moved or cancelled stays as they left it
  await store.updatePrintJobs({
    selector: { id: plan.ids, status: plan.from },
    data: {
      status: change.status,
      ...(change.tracking_number ? { tracking_number: change.tracking_number } : {}),
      ...(change.notes !== undefined ? { notes: change.notes } : {}),
    },
  })
  return { ok: true }
}

/** Corrects the number on jobs already with the carrier; an empty one clears it */
export async function correctTracking({ store }: BoardDeps, orderId: string, trackingNumber: string): Promise<MoveResult> {
  const jobs = await listAllJobs(store, { order_id: orderId })
  if (jobs.length === 0) return { ok: false, code: 404, message: "Đơn này không có bản in nào." }

  const shipped = jobs.filter((j) => j.status === "shipped").map((j) => j.id)
  if (shipped.length === 0) {
    return { ok: false, code: 400, message: "Chỉ sửa được mã vận đơn khi đơn đang giao. Hãy tải lại để xem trạng thái mới nhất." }
  }
  await store.updatePrintJobs({ selector: { id: shipped }, data: { tracking_number: trackingNumber || null } })
  return { ok: true }
}
