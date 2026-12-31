import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listTransactions } from "../../../../lib/transfer/transactions"
import { firstMessage } from "../../print-board/validators"
import { listSchema } from "../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const query = listSchema.safeParse(req.query)
  if (!query.success) {
    res.status(400).json({ message: firstMessage(query.error) })
    return
  }
  res.json(await listTransactions(req.scope, query.data))
}
