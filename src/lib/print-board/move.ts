import type { PrintJobStatus } from "@tshirt-platform/shared"
import { ORDER_MONEY_FIELDS } from "../transfer/order-payment"
import { planMove } from "./board"
import { fetchOrders, listAllJobs, type BoardDeps } from "./load"

export type MoveResult = { ok: true } | { ok: false; code: 400 | 404; message: string }

/** Why an order must not be printed: it was cancelled, or its transfer has not arrived */
export type Hold = "canceled" | "unpaid"

export const HOLD_MESSAGE: Record<Hold, string> = {
  canceled: "Đơn hàng này đã huỷ nên không in nữa. Chỉ còn huỷ in được.",
  unpaid: "Đơn này chưa nhận đủ tiền chuyển khoản nên chưa in được. Nếu tiền đã về, bấm “Đã nhận được tiền”.",
}

/** Every way to move a print on asks this, also the ones that change one job at a time */
export async function holdOf({ query, payments }: Pick<BoardDeps, "query" | "payments">, orderId: string): Promise<Hold | null> {
  const orders = await fetchOrders(query, [orderId], ORDER_MONEY_FIELDS)
  if (orders.get(orderId)?.status === "canceled") return "canceled"
  return (await payments.of([...orders.values()])).get(orderId)?.waiting ? "unpaid" : null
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
  const hold = change.status === "cancelled" ? null : await holdOf(deps, orderId)
  if (hold) return { ok: false, code: 400, message: HOLD_MESSAGE[hold] }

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
