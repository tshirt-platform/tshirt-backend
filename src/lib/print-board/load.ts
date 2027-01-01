import { DISCOUNT_FIELDS } from "../discounts/order"
import type { Scope } from "../transfer/deps"
import { ORDER_MONEY_FIELDS } from "../transfer/order-payment"
import { countByStatus, groupByOrder, type BoardFilter, type JobRow, type OrderGroup, type StatusCounts } from "./board"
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
  ...SEARCH_FIELDS, ...ORDER_MONEY_FIELDS, ...DISCOUNT_FIELDS, "created_at",
  // items.quantity comes back only when the line's detail is requested with it
  "items.id", "items.title", "items.quantity", "items.detail.quantity", "items.metadata", "items.product.metadata",
  "shipping_address.address_1", "shipping_address.address_2", "shipping_address.city", "shipping_address.province",
  "payment_collections.captured_amount", "payment_collections.refunded_amount",
]

export async function listAllJobs(store: PrintJobStore, filters: object, select?: string[]): Promise<JobDetail[]> {
  const jobs: JobDetail[] = []
  for (;;) {
    const batch = await store.listPrintJobs(filters, { select, skip: jobs.length, take: BATCH, order: { id: "ASC" } })
    jobs.push(...batch)
    if (batch.length < BATCH) return jobs
  }
}

export async function fetchOrders(query: OrderQuery, ids: string[], fields: string[], only: object = {}): Promise<Map<string, OrderRow>> {
  const orders = new Map<string, OrderRow>()
  for (let i = 0; i < ids.length; i += BATCH) {
    const id = ids.slice(i, i + BATCH)
    const { data } = await query.graph({ entity: "order", fields, filters: { id, ...only }, pagination: { skip: 0, take: id.length } })
    for (const order of data as OrderRow[]) orders.set(order.id, order)
  }
  return orders
}

export interface BoardQuery {
  status?: BoardFilter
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
  const rows: JobRow[] = await listAllJobs(store, {}, ["id", "order_id", "status", "tracking_number"])
  const [canceled, waiting] = await Promise.all([
    canceledOrders(query, [...new Set(rows.map((r) => r.order_id))]), deps.payments.waitingOrderIds(),
  ])
  let groups: OrderGroup[] = groupByOrder(rows, new Set(waiting), canceled)
  const owed = await owedOrders(deps, groups.filter((g) => g.status === "cancelled").map((g) => g.orderId))
  // Money is owed for an order without prints too; it has no place in the other tabs
  const printed = new Set(groups.map((g) => g.orderId))
  groups.push(...[...owed].filter((id) => !printed.has(id)).map((orderId) => ({ orderId, status: "cancelled" as const, jobs: [] })))

  if (q) {
    const found = await fetchOrders(query, groups.map((g) => g.orderId), SEARCH_FIELDS)
    groups = groups.filter((g) => {
      const order = found.get(g.orderId)
      return order !== undefined && matchesSearch(q, order, g.jobs)
    })
  }

  const listed = groups.filter((g) => g.jobs.length > 0)
  const toReturn = groups.filter((g) => owed.has(g.orderId))
  const counts = countByStatus(listed, toReturn.length)
  const matching = status === "to_return" ? toReturn : status ? listed.filter((g) => g.status === status) : listed
  const orders = await loadOrders(deps, matching.slice(offset, offset + limit).map((g) => g.orderId))
  return { orders, count: matching.length, counts, offset, limit }
}

async function canceledOrders(query: OrderQuery, ids: string[]): Promise<Set<string>> {
  const orders = await fetchOrders(query, ids, ["id", "status"], { status: "canceled" })
  return new Set([...orders.values()].filter((o) => o.status === "canceled").map((o) => o.id))
}

/** Orders whose customer is still to get money back */
async function owedOrders({ query, payments }: BoardDeps, cancelled: string[]): Promise<Set<string>> {
  const orders = await fetchOrders(query, await payments.maybeOwed(cancelled), ORDER_MONEY_FIELDS)
  const money = await payments.of([...orders.values()])
  return new Set([...money].filter(([, p]) => p.to_return > 0).map(([id]) => id))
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
