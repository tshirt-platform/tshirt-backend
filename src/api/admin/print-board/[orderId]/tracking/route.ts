import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { boardDeps, loadBoardOrder } from "../../../../../lib/print-board/load"
import { correctTracking } from "../../../../../lib/print-board/move"
import { firstMessage, trackingSchema } from "../../validators"

/** Changes only the tracking number of the order's shipped jobs */
export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = trackingSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }

  const deps = boardDeps(req.scope)
  const result = await correctTracking(deps, req.params.orderId, body.data.tracking_number)
  if (!result.ok) {
    res.status(result.code).json({ message: result.message })
    return
  }
  res.json({ order: await loadBoardOrder(deps, req.params.orderId) })
}
