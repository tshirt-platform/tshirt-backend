import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadEmails } from "../../../../lib/emails/deps"
import { checkSchema, cleanPassword, sameAccount, smtpProblem } from "../../../../lib/emails/form"
import { checkSmtp, SendFailure } from "../../../../lib/emails/smtp"
import { firstMessage } from "../../print-board/validators"

/** Connects and signs in with what is on screen, without sending or saving anything */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = checkSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const { smtp } = body.data
  const typed = cleanPassword(smtp, body.data.password ?? "")
  const stored = await loadEmails(req.scope)
  const password = typed || (sameAccount(smtp, stored.settings.smtp) ? stored.password : "")
  const answer = (ok: boolean, message: string) => void res.json({ ok, message })
  if (smtp.user && !password) return answer(false, "Hãy nhập mật khẩu của tài khoản này.")
  const problem = await smtpProblem(smtp)
  if (problem) return answer(false, problem)
  try {
    await checkSmtp(smtp, password)
    answer(true, smtp.user ? "Máy chủ mail đã nhận tài khoản này. Hãy gửi thử một mail để chắc mail tới nơi." : "Kết nối được. Hãy gửi thử một mail để chắc mail tới nơi.")
  } catch (e) {
    if (!(e instanceof SendFailure)) throw e
    req.scope.resolve("logger").warn(`Emails: connection check: ${e.detail}`)
    answer(false, e.message)
  }
}
