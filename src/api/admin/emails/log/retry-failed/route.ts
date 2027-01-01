import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { emailLog, loadEmails } from "../../../../../lib/emails/deps"
import { canSend, flushEmails } from "../../../../../lib/emails/send"
import { weekAgo } from "../../../../../lib/emails/view"

/** Everything that failed in the last week, except what may have arrived. For after a wrong password was put right */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  if (!canSend(await loadEmails(req.scope))) {
    res.status(400).json({ message: "Mail đang tắt hoặc chưa cài xong." })
    return
  }
  const logger = req.scope.resolve("logger")
  const count = await emailLog(req.scope).againFailed(weekAgo())
  if (count > 0) void flushEmails(req.scope).catch((e: unknown) => logger.error(`Emails: ${e instanceof Error ? e.message : String(e)}`))
  res.status(202).json({ count })
}
