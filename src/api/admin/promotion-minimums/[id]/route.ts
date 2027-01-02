import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { promotions } from "../../../../lib/discounts/cart"
import { MOST_MINIMUM } from "../../../../lib/discounts/minimum"
import { firstMessage } from "../../print-board/validators"

const RANGE = "Đơn tối thiểu phải là số tiền từ 0 đến 100.000.000 ₫."
const bodySchema = z.object({
  minimum: z.number({ required_error: RANGE, invalid_type_error: RANGE }).int(RANGE).min(0, RANGE).max(MOST_MINIMUM, RANGE),
})

const unknown = (res: MedusaResponse) => res.status(404).json({ message: "Không tìm thấy mã giảm giá này." })

/** From how much an order has to be before a promotion counts. `minimum` is null where it cannot be set */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const found = await promotions(req.scope).readMinimum(req.params.id)
  if (!found) unknown(res)
  else res.json(found)
}

export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = bodySchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const found = await promotions(req.scope).readMinimum(req.params.id)
  if (!found) {
    unknown(res)
    return
  }
  if (found.minimum === null) {
    res.status(400).json({ message: "Giảm theo số lượng không có đơn tối thiểu." })
    return
  }
  await promotions(req.scope).saveMinimum(req.params.id, body.data.minimum)
  res.json(await promotions(req.scope).readMinimum(req.params.id))
}
