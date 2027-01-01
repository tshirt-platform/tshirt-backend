import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { outdated } from "../../../../../../lib/emails/due"
import { isKind } from "../../../../../../lib/emails/kinds"
import { loadSnapshot } from "../../../../../../lib/emails/order"
import { canSend, flushEmails } from "../../../../../../lib/emails/send"
import { emailLog, loadEmails } from "../../../../../../lib/emails/deps"

const bodySchema = z.object({ even_outdated: z.boolean().optional() })

/** Sends one email again, as the order is now. The answer does not wait for the mail server */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  if (!canSend(await loadEmails(req.scope))) {
    res.status(400).json({ message: "Mail đang tắt hoặc chưa cài xong. Hãy xem Cài đặt > Email." })
    return
  }
  const logger = req.scope.resolve("logger")
  const [row] = await emailLog(req.scope).listOrderEmails({ id: req.params.id }, { take: 1 })
  if (!row) {
    res.status(404).json({ message: "Không tìm thấy mail này." })
    return
  }
  const order = await loadSnapshot(req.scope, row.order_id)
  const old = order && isKind(row.kind) ? outdated(row.kind, order) : null
  // The page warns first. This is for an order that moved on while the page was open
  if (old && !bodySchema.safeParse(req.body ?? {}).data?.even_outdated) {
    res.status(409).json({ message: `${old} Hãy xem lại đơn rồi bấm Gửi lại nếu vẫn muốn gửi.` })
    return
  }
  if (!(await emailLog(req.scope).again(req.params.id))) {
    res.status(409).json({ message: "Mail này đang được gửi rồi. Hãy tải lại trang." })
    return
  }
  void flushEmails(req.scope).catch((e: unknown) => logger.error(`Emails: ${e instanceof Error ? e.message : String(e)}`))
  res.status(202).json({ ok: true })
}
