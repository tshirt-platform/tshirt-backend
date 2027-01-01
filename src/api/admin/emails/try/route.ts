import { randomUUID } from "node:crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { isEmail, storeUrlOf } from "../../../../lib/emails/addresses"
import { compose, sampleOrder } from "../../../../lib/emails/compose"
import { loadEmails } from "../../../../lib/emails/deps"
import { smtpProblem } from "../../../../lib/emails/form"
import { KINDS } from "../../../../lib/emails/kinds"
import { senderOf } from "../../../../lib/emails/send"
import { bodyOf, subjectOf } from "../../../../lib/emails/settings"
import { openMailbox, SendFailure, sendMessage } from "../../../../lib/emails/smtp"
import { createRateLimiter } from "../../../../lib/rate-limit"
import { loadBrand } from "../../../../lib/shop-brand"

const bodySchema = z.object({ kind: z.enum(KINDS), to: z.string().trim().refine(isEmail, "Địa chỉ nhận thử không đúng dạng email.") })
const limiter = createRateLimiter(20, 10 * 60_000)

/** Sends one email about an order that does not exist, with the saved settings, also while emails are switched off */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const refuse = (status: number, message: string) => void res.status(status).json({ message })
  const body = bodySchema.safeParse(req.body ?? {})
  if (!body.success) return refuse(400, body.error.issues[0].path[0] === "to" ? "Địa chỉ nhận thử không đúng dạng email." : "Hãy chọn mail muốn gửi thử.")
  if (!limiter.hit("all").allowed) return refuse(429, "Đã gửi thử nhiều lần. Hãy đợi vài phút.")

  const loaded = await loadEmails(req.scope)
  const { settings, password } = loaded
  if (!settings.from_address || (settings.smtp.user && !password)) return refuse(400, "Hãy điền máy chủ mail và địa chỉ gửi rồi bấm Lưu trước.")
  const problem = await smtpProblem(settings.smtp)
  if (problem) return refuse(400, problem)
  const brand = await loadBrand(req.scope)
  const store = storeUrlOf(settings) ?? "https://example.com"
  const { kind, to } = body.data
  const mail = compose({ subject: `[Gửi thử] ${subjectOf(settings, kind)}`, body: bodyOf(settings, kind) }, sampleOrder(store, kind, brand), brand, store)
  try {
    await sendMessage(await openMailbox(settings.smtp, password), { ...senderOf(loaded, brand), to, id: `<try.${randomUUID()}@${settings.from_address.split("@")[1]}>`, ...mail })
    res.json({ ok: true, message: `Đã gửi tới ${to}. Nếu không thấy, hãy xem cả mục Spam.` })
  } catch (e) {
    if (!(e instanceof SendFailure)) throw e
    req.scope.resolve("logger").warn(`Emails: trial email: ${e.detail}`)
    res.json({ ok: false, message: e.message })
  }
}
