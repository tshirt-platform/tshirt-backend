import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { adminEmail } from "../../../../../lib/admin-user"
import { boardDeps, loadBoardOrder } from "../../../../../lib/print-board/load"
import { ledger } from "../../../../../lib/transfer/deps"
import { loadPayment } from "../../../../../lib/transfer/payment"
import { settle } from "../../../../../lib/transfer/settle"
import { firstMessage, paymentSchema } from "../../validators"

/** What an admin knows about an order's money and the bank's messages do not say: it is there, or it went back */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = paymentSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const { orderId } = req.params
  const found = await loadPayment(req.scope, orderId)
  if (!found) {
    res.status(404).json({ message: "Đơn này không thanh toán bằng chuyển khoản." })
    return
  }

  const { payment, money, state } = found
  const refuse = (message: string) => void res.status(400).json({ message })
  const by = await adminEmail(req)
  if (body.data.action === "received") {
    const { total, note } = body.data
    if (money.canceled) return refuse("Đơn hàng đã huỷ nên không nhận tiền nữa.")
    if (total > money.total) return refuse("Số tiền đã nhận không được lớn hơn tổng đơn.")
    await ledger(req.scope).confirm(payment.id, total, note, by)
    await settle(req.scope, orderId)
  } else {
    if (state.to_return !== body.data.amount) return refuse("Số tiền cần trả vừa thay đổi. Hãy tải lại trang.")
    await ledger(req.scope).markReturned(payment.id, state.to_return, state.returned, body.data.note, by)
  }
  res.json({ order: await loadBoardOrder(boardDeps(req.scope), orderId) })
}
