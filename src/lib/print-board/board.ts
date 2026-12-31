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

export interface OrderGroup {
  orderId: string
  status: PrintJobStatus
  jobs: JobRow[]
}

export type StatusCounts = Record<PrintJobStatus | "all", number>

/** The least advanced job still alive decides; an order is cancelled only when all its jobs are */
export function deriveStatus(jobs: { status: PrintJobStatus }[]): PrintJobStatus {
  return PRINT_JOB_STATUSES.find((s) => s !== "cancelled" && jobs.some((j) => j.status === s)) ?? "cancelled"
}

/** One entry per order, newest first: order ids are ULIDs, so they sort by creation time */
export function groupByOrder(jobs: JobRow[]): OrderGroup[] {
  const groups = new Map<string, JobRow[]>()
  for (const job of jobs) {
    const group = groups.get(job.order_id)
    if (group) group.push(job)
    else groups.set(job.order_id, [job])
  }
  return [...groups]
    .map(([orderId, list]) => ({ orderId, status: deriveStatus(list), jobs: list }))
    .sort((a, b) => (a.orderId < b.orderId ? 1 : -1))
}

export function countByStatus(groups: { status: PrintJobStatus }[]): StatusCounts {
  const counts: StatusCounts = {
    all: groups.length, pending: 0, proof_approved: 0, processing: 0, shipped: 0, delivered: 0, cancelled: 0,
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
