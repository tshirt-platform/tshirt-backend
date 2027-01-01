import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { listEmails, weekAgo } from "../../../../lib/emails/view"

const querySchema = z.object({
  order_id: z.string().regex(/^order_[0-9A-Za-z]{10,40}$/).optional(),
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

/** The emails of one order, or those of the last week that failed */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const query = querySchema.safeParse(req.query)
  if (!query.success) {
    res.status(400).json({ message: "Yêu cầu không hợp lệ." })
    return
  }
  const { order_id, offset, limit } = query.data
  res.json(await listEmails(req.scope, order_id ? { order_id } : { state: "failed", created_at: { $gte: weekAgo() } }, { skip: offset, take: limit }))
}
