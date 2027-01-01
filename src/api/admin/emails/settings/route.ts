import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { storeUrlOf } from "../../../../lib/emails/addresses"
import { loadEmails } from "../../../../lib/emails/deps"
import { cleanPassword, sameAccount, settingsSchema, smtpProblem } from "../../../../lib/emails/form"
import { shopAddressOf } from "../../../../lib/emails/send"
import { EMAIL_SETTINGS, nextSince, PASSWORD } from "../../../../lib/emails/settings"
import { checkSmtp, SendFailure } from "../../../../lib/emails/smtp"
import { viewEmails } from "../../../../lib/emails/view"
import { loadBrand } from "../../../../lib/shop-brand"
import { shopSettings } from "../../../../lib/transfer/deps"
import { firstMessage } from "../../print-board/validators"

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(await viewEmails(req.scope))
}

/** Emails are only switched on once the mail server has let this shop in */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const refuse = (message: string) => void res.status(400).json({ message })
  const body = settingsSchema.safeParse(req.body ?? {})
  if (!body.success) return refuse(firstMessage(body.error))

  const { password, ...settings } = body.data
  const typed = password && cleanPassword(settings.smtp, password)
  const before = await loadEmails(req.scope)
  const moved = !sameAccount(settings.smtp, before.settings.smtp)
  const usable = typed === undefined ? (moved ? "" : before.password) : (typed ?? "")

  if (settings.enabled) {
    if (!settings.smtp.host) return refuse("Muốn bật thì cần điền máy chủ SMTP.")
    if (!settings.from_address) return refuse("Muốn bật thì cần điền địa chỉ gửi.")
    if (!storeUrlOf(settings)) return refuse("Chưa biết địa chỉ trang bán hàng. Hãy điền ở mục Người gửi.")
    if (settings.kinds.new_order.on && !shopAddressOf({ settings }, await loadBrand(req.scope))) {
      return refuse("Mail báo đơn mới cần email của cửa hàng. Hãy điền ở mục Người gửi, hoặc tắt mail đó.")
    }
    if (settings.smtp.user && !usable) return refuse(moved ? "Đổi máy chủ hoặc tên đăng nhập thì cần nhập lại mật khẩu." : "Muốn bật thì cần nhập mật khẩu SMTP.")
    const problem = await smtpProblem(settings.smtp)
    if (problem) return refuse(problem)
    const untouched = before.settings.enabled && typed === undefined && JSON.stringify(settings.smtp) === JSON.stringify(before.settings.smtp)
    try {
      if (!untouched) await checkSmtp(settings.smtp, usable)
    } catch (e) {
      const failure = e as SendFailure
      req.scope.resolve("logger").warn(`Emails: connection check: ${failure.detail || failure.message}`)
      return refuse(`Chưa lưu, vì chưa gửi mail được. ${failure.message}`)
    }
  }
  const since = nextSince(before.settings, before.since, settings)
  // A password without its account is of no use to anyone
  await shopSettings(req.scope).save(EMAIL_SETTINGS, { ...settings, since }, { [PASSWORD]: typed === undefined ? (moved ? null : undefined) : typed || null })
  res.json(await viewEmails(req.scope))
}
