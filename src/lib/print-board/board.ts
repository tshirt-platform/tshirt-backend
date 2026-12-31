import { PRINT_JOB_STATUSES, type PrintJobStatus } from "@tshirt-platform/shared"
import { VALID_TRANSITIONS } from "../../modules/print-order/service"
import { STATUS_LABEL } from "./labels"

/** The columns needed to place a job on the board */
export interface JobRow {
  id: string
  order_id: string
  status: PrintJobStatus
  tracking_number?: string | null
}

/** Where an order stands on the page: at a print step, or in front of all of them while its transfer is missing */
export type BoardStatus = PrintJobStatus | "waiting_payment"
/** A tab of the page: one status, or the orders whose customer gets money back, whatever their status */
export type BoardFilter = BoardStatus | "to_return"

export interface OrderGroup {
  orderId: string
  status: BoardStatus
  jobs: JobRow[]
}

export type StatusCounts = Record<BoardFilter | "all", number>

/** The least advanced job still alive decides; an order is cancelled only when all its jobs are */
export function deriveStatus(jobs: { status: PrintJobStatus }[]): PrintJobStatus {
  return PRINT_JOB_STATUSES.find((s) => s !== "cancelled" && jobs.some((j) => j.status === s)) ?? "cancelled"
}

const NOT_PRINTED: PrintJobStatus[] = ["pending", "proof_approved"]

/** An order that was printed anyway keeps showing where it really is, unless the order itself was cancelled */
export function boardStatus(status: PrintJobStatus, waiting: boolean, canceled = false): BoardStatus {
  if (canceled) return "cancelled"
  return waiting && NOT_PRINTED.includes(status) ? "waiting_payment" : status
}

/** One entry per order, newest first: order ids are ULIDs, so they sort by creation time */
export function groupByOrder(
  jobs: JobRow[], waiting: ReadonlySet<string> = new Set(), canceled: ReadonlySet<string> = new Set()
): OrderGroup[] {
  const groups = new Map<string, JobRow[]>()
  for (const job of jobs) {
    const group = groups.get(job.order_id)
    if (group) group.push(job)
    else groups.set(job.order_id, [job])
  }
  return [...groups]
    .map(([orderId, list]) => ({ orderId, status: boardStatus(deriveStatus(list), waiting.has(orderId), canceled.has(orderId)), jobs: list }))
    .sort((a, b) => (a.orderId < b.orderId ? 1 : -1))
}

export function countByStatus(groups: { status: BoardStatus }[], toReturn = 0): StatusCounts {
  const counts: StatusCounts = {
    all: groups.length, waiting_payment: 0, to_return: toReturn, pending: 0, proof_approved: 0, processing: 0, shipped: 0, delivered: 0, cancelled: 0,
  }
  for (const g of groups) counts[g.status] += 1
  return counts
}

export type MovePlan = { ids: string[]; from: PrintJobStatus[] } | { error: string }

/**
 * Which jobs of an order move to `target`, decided before anything is written.
 * Jobs at other steps stay where they are, except when cancelling: that takes the
 * whole order or nothing, since part of it may already be with the carrier.
 */
export function planMove(jobs: JobRow[], target: PrintJobStatus): MovePlan {
  const live = jobs.filter((j) => j.status !== "cancelled")
  if (live.length === 0) return { error: "Đơn in này đã huỷ, không đổi trạng thái được nữa." }

  const movable = live.filter((j) => VALID_TRANSITIONS[j.status].includes(target))
  if (target === "cancelled" && movable.length < live.length) {
    return { error: "Đơn đã giao cho vận chuyển, không huỷ được nữa." }
  }
  if (movable.length === 0) {
    const current = STATUS_LABEL[deriveStatus(live)]
    return { error: `Đơn đang ở bước “${current}”, không chuyển sang “${STATUS_LABEL[target]}” được. Hãy tải lại để xem trạng thái mới nhất.` }
  }
  return { ids: movable.map((j) => j.id), from: [...new Set(movable.map((j) => j.status))] }
}
