import { z } from "zod"
import { isPrivateHost, resolvesToPrivate } from "../public-host"
import { isEmail } from "./addresses"
import { KIND_INFO, KINDS, type Kind } from "./kinds"
import { templateProblem } from "./placeholders"
import { PRESETS, SECURITIES, type Smtp } from "./settings"

const line = (label: string, max: number) =>
  z.string({ required_error: `Thiếu ${label}.`, invalid_type_error: `${label} không hợp lệ.` }).trim()
    .max(max, `${label} dài tối đa ${max} ký tự.`).regex(/^[^\u0000-\u001f\u007f]*$/, `${label} phải nằm trên một dòng.`)
const email = (label: string) => line(label, 254).refine((v) => v === "" || isEmail(v), `${label} không đúng dạng email.`)

export const smtpSchema = z.object({
  preset: z.enum(PRESETS, { errorMap: () => ({ message: "Hãy chọn dịch vụ mail trong danh sách." }) }),
  host: line("Máy chủ SMTP", 253).transform((v) => v.toLowerCase())
    .refine((v) => /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(v), "Máy chủ SMTP chỉ gồm tên như smtp.gmail.com, không có http://."),
  port: z.number({ required_error: "Thiếu cổng.", invalid_type_error: "Cổng phải là số." }).int("Cổng phải là số.")
    .min(1, "Cổng phải từ 1 đến 65535.").max(65535, "Cổng phải từ 1 đến 65535."),
  security: z.enum(SECURITIES, { errorMap: () => ({ message: "Hãy chọn kiểu bảo mật." }) }),
  user: line("Tên đăng nhập", 254),
})
/** A new one replaces the old, null removes it, left out keeps it. Gmail shows its app passwords with spaces */
const password = z.string().max(500, "Mật khẩu dài tối đa 500 ký tự.").regex(/^[^\u0000-\u001f\u007f]*$/, "Mật khẩu có ký tự lạ. Hãy chép lại.").nullable().optional()
export const checkSchema = z.object({ smtp: smtpSchema, password })

const template = z.object({
  on: z.boolean({ required_error: "Thiếu trạng thái bật tắt." }),
  subject: line("Tiêu đề", 200).nullable(),
  body: z.string().max(5000, "Nội dung dài tối đa 5000 ký tự.").nullable(),
})

/** Why a kind's own text cannot be saved, or null */
export function kindProblem(kind: Kind, t: { subject: string | null; body: string | null }): string | null {
  const allowed = KIND_INFO[kind].placeholders
  const problem = (t.subject && templateProblem("subject", t.subject, allowed)) || (t.body && templateProblem("body", t.body, allowed))
  return problem ? `Mail “${KIND_INFO[kind].label}”: ${problem}` : null
}

function storeUrl(value: string): string | null {
  if (value === "") return ""
  if (!URL.canParse(value)) return null
  const url = new URL(value)
  return /^https?:$/.test(url.protocol) && !url.username && !url.password && !url.search && !url.hash ? (url.origin + url.pathname).replace(/\/+$/, "") : null
}

export const settingsSchema = checkSchema.extend({
  enabled: z.boolean({ required_error: "Thiếu trạng thái bật tắt." }),
  from_name: line("Tên người gửi", 100), from_address: email("Địa chỉ gửi"), reply_to: email("Địa chỉ nhận trả lời"),
  shop_address: email("Email của cửa hàng"),
  store_url: line("Địa chỉ trang bán hàng", 300).transform((v, ctx) => {
    const url = storeUrl(v)
    if (url === null) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Địa chỉ trang bán hàng phải có dạng https://tenshop.vn." })
    return url ?? ""
  }),
  reminder_hours: z.number({ invalid_type_error: "Số giờ phải là số." }).int("Số giờ phải là số nguyên.").min(1, "Nhắc sau ít nhất 1 giờ.").max(168, "Nhắc sau nhiều nhất 168 giờ."),
  kinds: z.object(Object.fromEntries(KINDS.map((k) => [k, template])) as Record<Kind, typeof template>),
}).superRefine((v, ctx) => {
  for (const kind of KINDS) {
    const message = kindProblem(kind, v.kinds[kind])
    if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["kinds", kind], message })
  }
})

const MAIL_PORTS = [25, 465, 587, 2525]

/** What may not be connected to from a real shop: an admin's form must not become a way to look round the server's own network */
export async function smtpProblem(smtp: Smtp, env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  if (env.NODE_ENV !== "production" || env.SMTP_PRIVATE_HOSTS === "true") return null
  if (!MAIL_PORTS.includes(smtp.port)) return `Cổng gửi mail là một trong các số ${MAIL_PORTS.join(", ")}.`
  if (smtp.security === "none" && smtp.user) return "Không gửi mật khẩu qua kết nối không mã hoá. Hãy chọn SSL/TLS hoặc STARTTLS."
  if (isPrivateHost(smtp.host) || (await resolvesToPrivate(smtp.host))) return "Máy chủ này nằm trong mạng nội bộ. Hãy dùng máy chủ mail có địa chỉ công khai."
  return null
}

/** Gmail shows its app passwords in groups of four, and the spaces are not part of them */
export const cleanPassword = (smtp: Smtp, password: string): string => (smtp.preset === "gmail" ? password.replace(/\s/g, "") : password)

/** The stored password belongs to one account on one server. It is never sent to another that was only just typed in */
export const sameAccount = (a: Smtp, b: Smtp): boolean => a.host === b.host && a.user === b.user
