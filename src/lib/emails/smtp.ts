import { createTransport } from "nodemailer"
import type { Smtp } from "./settings"

/** `setup`: nothing can be sent until the shop corrects something. `uncertain`: the mail may have gone out all the same */
export type FailureKind = "setup" | "later" | "refused" | "uncertain"
export class SendFailure extends Error {
  constructor(readonly kind: FailureKind, message: string, readonly detail = "") {
    super(message)
  }
}

export interface Message {
  from: { name: string; address: string }
  to: string
  replyTo: string | null
  subject: string
  html: string
  text: string
  /** The same for every try of one email, so that a mail server can tell a repeated one */
  id: string
}

interface SmtpError {
  code?: string
  originalCode?: string
  responseCode?: number
  command?: string
  syscall?: string
  timeoutType?: string
  message?: string
}

const text = (e: SmtpError): string => String(e.message ?? e).replace(/\s+/g, " ").slice(0, 300)

/** Errors from before the message itself was handed over. Anything unknown is taken for a mail that may be gone */
function beforeSending(e: SmtpError): boolean {
  return ["connect", "getaddrinfo"].includes(e.syscall ?? "")
    || ["CONNECT_TIMEOUT", "GREETING_TIMEOUT", "UPGRADE_TIMEOUT"].includes(e.timeoutType ?? "")
}

const TLS = "Không mở được kết nối mã hoá. Hãy thử đổi kiểu bảo mật: cổng 465 dùng SSL/TLS, cổng 587 dùng STARTTLS."
const UNCERTAIN = "Mất kết nối giữa lúc gửi nên không rõ mail đã đi chưa."

export function failureOf(error: unknown): SendFailure {
  const e = error as SmtpError
  const fail = (kind: FailureKind, message: string) => new SendFailure(kind, message, text(e))
  if (e.code === "EAUTH") return fail("setup", "Máy chủ mail không nhận tên đăng nhập hoặc mật khẩu này.")
  if (e.code === "EDNS") return fail("setup", "Không tìm thấy máy chủ mail này. Hãy kiểm tra lại tên máy chủ.")
  if (e.code === "ETLS") return fail("setup", TLS)
  if (e.responseCode) {
    const said = `Máy chủ mail trả lời: ${text(e).replace(/^.*?(?=\b[45]\d\d[ -])/, "").slice(0, 160)}`
    // Almost always a sender address or a domain that is not allowed to send yet
    if (e.command === "MAIL FROM") return fail("setup", `Máy chủ mail không cho gửi từ địa chỉ này. ${said}`)
    if (e.responseCode < 500) return fail("later", said)
    return fail("refused", e.command === "RCPT TO" ? `Địa chỉ người nhận bị từ chối. ${said}` : said)
  }
  if (e.code === "EENVELOPE") return fail("refused", "Địa chỉ email người nhận không hợp lệ.")
  if (beforeSending(e)) return fail("setup", "Không kết nối được máy chủ mail. Hãy kiểm tra tên máy chủ, cổng và tường lửa của máy chủ web.")
  return fail("uncertain", UNCERTAIN)
}

function transportFor(smtp: Smtp, password: string) {
  return createTransport({
    host: smtp.host, port: smtp.port,
    secure: smtp.security === "tls", requireTLS: smtp.security === "starttls", ignoreTLS: smtp.security === "none",
    auth: smtp.user ? { user: smtp.user, pass: password } : undefined,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000, dnsTimeout: 10_000,
    disableFileAccess: true, disableUrlAccess: true,
  })
}

/** Connects and signs in, and sends nothing */
export async function checkSmtp(smtp: Smtp, password: string): Promise<void> {
  const transport = transportFor(smtp, password)
  try {
    await transport.verify()
  } catch (e) {
    const failure = failureOf(e)
    // No mail was under way, whatever broke the connection
    throw failure.kind === "uncertain" ? new SendFailure("setup", `Máy chủ mail ngắt kết nối giữa chừng. ${TLS}`, failure.detail) : failure
  } finally {
    transport.close()
  }
}

export async function sendMessage(smtp: Smtp, password: string, message: Message): Promise<void> {
  const transport = transportFor(smtp, password)
  try {
    await transport.sendMail({
      from: message.from,
      // As an object, so that nothing in it is read as a second recipient
      to: { name: "", address: message.to },
      ...(message.replyTo ? { replyTo: { name: "", address: message.replyTo } } : {}),
      subject: message.subject, html: message.html, text: message.text, messageId: message.id,
      headers: { "Auto-Submitted": "auto-generated", "X-Auto-Response-Suppress": "All" },
    })
  } catch (e) {
    throw failureOf(e)
  } finally {
    transport.close()
  }
}
