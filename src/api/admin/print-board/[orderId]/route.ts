import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { orderChanged } from "../../../../lib/emails/notice"
import { boardDeps, loadBoardOrder } from "../../../../lib/print-board/load"
import { moveOrder } from "../../../../lib/print-board/move"
import { firstMessage, moveOrderSchema } from "../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const order = await loadBoardOrder(boardDeps(req.scope), req.params.orderId)
  if (!order) {
    res.status(404).json({ message: "Không tìm thấy đơn hàng." })
    return
  }
  res.json({ order })
}

/** Moves the order's print jobs one step on, or cancels them all */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = moveOrderSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }

  const deps = boardDeps(req.scope)
  const result = await moveOrder(deps, req.params.orderId, body.data)
  if (!result.ok) {
    res.status(result.code).json({ message: result.message })
    return
  }
  void orderChanged(req.scope, req.params.orderId)
  res.json({ order: await loadBoardOrder(deps, req.params.orderId) })
}
