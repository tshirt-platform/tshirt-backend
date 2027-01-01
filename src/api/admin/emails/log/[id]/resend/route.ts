import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { canSend, flushEmails } from "../../../../../../lib/emails/send"
import { emailLog, loadEmails } from "../../../../../../lib/emails/deps"

/** Sends one email again, as the order is now. The answer does not wait for the mail server */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  if (!canSend(await loadEmails(req.scope))) {
    res.status(400).json({ message: "Mail đang tắt hoặc chưa cài xong. Hãy xem Cài đặt > Email." })
    return
  }
  const logger = req.scope.resolve("logger")
  if (!(await emailLog(req.scope).again(req.params.id))) {
    res.status(409).json({ message: "Mail này đang được gửi rồi. Hãy tải lại trang." })
    return
  }
  void flushEmails(req.scope).catch((e: unknown) => logger.error(`Emails: ${e instanceof Error ? e.message : String(e)}`))
  res.status(202).json({ ok: true })
}
