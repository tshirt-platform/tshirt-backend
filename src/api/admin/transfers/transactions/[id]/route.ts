import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { adminEmail } from "../../../../../lib/admin-user"
import { parseOrderRef } from "../../../../../lib/order-tracking/lookup"
import { ledger } from "../../../../../lib/transfer/deps"
import { loadPayment } from "../../../../../lib/transfer/payment"
import { settle } from "../../../../../lib/transfer/settle"
import { firstMessage } from "../../../print-board/validators"
import { handleSchema } from "../../validators"

/** An admin decides what a transaction is: money for an order, nothing to do with one, or already confirmed */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = handleSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const service = ledger(req.scope)
  const { id } = req.params
  const by = await adminEmail(req)

  if (body.data.action === "set_aside") {
    await service.setAside(id, by)
  } else if (body.data.action === "assign") {
    const orderId = await findOrderId(req, body.data.order)
    const found = orderId ? await loadPayment(req.scope, orderId) : null
    if (!orderId || !found) {
      const message = orderId
        ? "Đơn này trả tiền khi nhận hàng nên không gán chuyển khoản được."
        : "Không tìm thấy đơn này. Nhập đúng số đơn, ví dụ 12."
      res.status(400).json({ message })
      return
    }
    await service.assign(id, found.payment.id, by)
    await settle(req.scope, orderId)
  } else {
    const paymentId = await service.review(id, body.data.action === "more_money", by)
    const payment = await service.retrieveTransferPayment(paymentId)
    await settle(req.scope, payment.order_id)
  }
  res.json({ ok: true })
}

async function findOrderId(req: MedusaRequest, text: string): Promise<string | null> {
  const ref = parseOrderRef(text)
  if (!ref) return null
  const { data } = await req.scope.resolve("query").graph({
    entity: "order", fields: ["id"],
    // The generated filter types call display_id a string; it is a number in the database
    filters: ("id" in ref ? { id: ref.id } : { display_id: ref.displayId }) as never,
  })
  return data[0]?.id ?? null
}
