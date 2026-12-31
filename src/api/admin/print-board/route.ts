import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { boardDeps, loadBoard } from "../../../lib/print-board/load"
import { boardQuerySchema, firstMessage } from "./validators"

/** Orders with their print jobs, for the "Đơn in" page */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const query = boardQuerySchema.safeParse(req.query)
  if (!query.success) {
    res.status(400).json({ message: firstMessage(query.error) })
    return
  }
  res.json(await loadBoard(boardDeps(req.scope), query.data))
}
