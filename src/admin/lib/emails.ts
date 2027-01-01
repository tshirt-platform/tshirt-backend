import type { Composed } from "../../lib/emails/compose"
import type { Kind } from "../../lib/emails/kinds"
import type { EmailSettings, KindSetting, Preset, Security, Smtp } from "../../lib/emails/settings"
import type { EmailLogRow, EmailSettingsView } from "../../lib/emails/view"
import { call, json } from "./api"

export type { Composed, EmailLogRow, EmailSettings, EmailSettingsView, Kind, KindSetting, Preset, Security, Smtp }
export type KindView = EmailSettingsView["kinds"][number]
export type Answer = { ok: boolean; message: string }

const withPassword = (password: string) => (password ? { password } : {})

export async function fetchSettings(): Promise<EmailSettingsView> {
  return (await call("/admin/emails/settings")).json()
}

/** An empty password means: keep the one that is stored */
export async function saveSettings(settings: EmailSettings, password: string): Promise<EmailSettingsView> {
  return (await call("/admin/emails/settings", json("POST", { ...settings, ...withPassword(password) }))).json()
}

export async function checkConnection(smtp: Smtp, password: string): Promise<Answer> {
  return (await call("/admin/emails/check", json("POST", { smtp, ...withPassword(password) }))).json()
}

export async function sendTrial(kind: Kind, to: string): Promise<Answer> {
  return (await call("/admin/emails/try", json("POST", { kind, to }))).json()
}

export async function preview(kind: Kind, { subject, body }: Pick<KindSetting, "subject" | "body">): Promise<Composed> {
  return (await call("/admin/emails/preview", json("POST", { kind, subject, body }))).json()
}

export async function fetchOrderEmails(orderId: string): Promise<EmailLogRow[]> {
  return (await (await call(`/admin/emails/log?limit=50&order_id=${encodeURIComponent(orderId)}`)).json()).emails
}

export async function fetchFailed(limit: number): Promise<{ emails: EmailLogRow[]; count: number }> {
  return (await call(`/admin/emails/log?limit=${limit}`)).json()
}

export async function resendEmail(id: string, evenOutdated: boolean): Promise<void> {
  await call(`/admin/emails/log/${id}/resend`, json("POST", { even_outdated: evenOutdated }))
}

export async function retryFailed(): Promise<number> {
  return (await (await call("/admin/emails/log/retry-failed", json("POST", {}))).json()).count
}

export interface PresetInfo {
  label: string
  smtp: Pick<Smtp, "host" | "port" | "security"> | null
  user: { label: string; placeholder: string; fixed?: string }
  password: string
  steps: string[]
  url: string | null
  note?: string
}

/** The mail services most shops have, with what to do on their site */
export const PRESET_INFO: Record<Preset, PresetInfo> = {
  gmail: {
    label: "Gmail",
    smtp: { host: "smtp.gmail.com", port: 465, security: "tls" },
    user: { label: "Địa chỉ Gmail", placeholder: "tenshop@gmail.com" },
    password: "Mật khẩu ứng dụng",
    url: "https://myaccount.google.com/apppasswords",
    steps: [
      "Bật Xác minh 2 bước cho tài khoản Google.",
      "Mở trang Mật khẩu ứng dụng, đặt một tên rồi bấm Tạo.",
      "Chép 16 chữ hiện ra và dán vào ô bên dưới. Không dùng mật khẩu đăng nhập Gmail.",
    ],
    note: "Gmail cho gửi khoảng 500 mail một ngày. Địa chỉ gửi phải là chính tài khoản Gmail này.",
  },
  resend: {
    label: "Resend",
    smtp: { host: "smtp.resend.com", port: 465, security: "tls" },
    user: { label: "Tên đăng nhập", placeholder: "resend", fixed: "resend" },
    password: "API key",
    url: "https://resend.com/domains",
    steps: [
      "Ở mục Domains, thêm tên miền của cửa hàng và làm theo phần hướng dẫn DNS.",
      "Khi tên miền báo Verified, vào API Keys và tạo một khoá có quyền Sending access.",
      "Dán khoá vào ô bên dưới. Địa chỉ gửi phải thuộc tên miền đó.",
    ],
  },
  brevo: {
    label: "Brevo",
    smtp: { host: "smtp-relay.brevo.com", port: 587, security: "starttls" },
    user: { label: "Login", placeholder: "xxxxxx@smtp-brevo.com" },
    password: "SMTP key",
    url: "https://app.brevo.com/settings/keys/smtp",
    steps: [
      "Ở mục Senders & Domains, thêm và xác minh tên miền hoặc địa chỉ gửi.",
      "Mở SMTP & API, bấm Generate a new SMTP key.",
      "Chép Login và khoá vừa tạo vào hai ô bên dưới.",
    ],
  },
  other: {
    label: "Khác",
    smtp: null,
    user: { label: "Tên đăng nhập", placeholder: "donhang@tenshop.vn" },
    password: "Mật khẩu",
    url: null,
    steps: ["Tìm phần SMTP trong hướng dẫn của nhà cung cấp mail rồi chép máy chủ, cổng, kiểu bảo mật và tài khoản vào đây."],
  },
}

export const SECURITY_LABEL: Record<Security, string> = {
  tls: "SSL/TLS (thường là cổng 465)", starttls: "STARTTLS (thường là cổng 587)", none: "Không mã hoá",
}

export const STATE: Record<EmailLogRow["state"], { label: string; color: "green" | "orange" | "red" | "grey" }> = {
  pending: { label: "Chờ gửi", color: "orange" }, sending: { label: "Đang gửi", color: "orange" }, sent: { label: "Đã gửi", color: "green" },
  failed: { label: "Không gửi được", color: "red" }, skipped: { label: "Bỏ qua", color: "grey" },
}
