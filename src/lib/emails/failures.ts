/** `setup`: nothing can be sent until the shop corrects something. `uncertain`: the mail may have gone out all the same */
export type FailureKind = "setup" | "later" | "refused" | "uncertain"
export class SendFailure extends Error {
  constructor(
    readonly kind: FailureKind, message: string, readonly detail = "",
    /** The mail server as a whole, so the next email would meet the same */
    readonly outage = kind === "setup"
  ) {
    super(message)
  }
}

interface SmtpError {
  code?: string
  responseCode?: number
  command?: string
  syscall?: string
  timeoutType?: string
  message?: string
}

const text = (e: SmtpError): string => String(e.message ?? e).replace(/\s+/g, " ").slice(0, 300)

const neverConnected = (e: SmtpError): boolean => ["connect", "getaddrinfo"].includes(e.syscall ?? "")
  || ["CONNECT_TIMEOUT", "GREETING_TIMEOUT", "UPGRADE_TIMEOUT"].includes(e.timeoutType ?? "")

/** Only these answers are about this one email. All others are about the connection or the account */
const ABOUT_THE_EMAIL = ["RCPT TO", "DATA"]
/** Gmail says with a 5xx that the day's allowance is used up, which is over tomorrow */
const DAILY_LIMIT = /\b5\.4\.5\b/

export const TLS = "Không mở được kết nối mã hoá. Hãy thử đổi kiểu bảo mật: cổng 465 dùng SSL/TLS, cổng 587 dùng STARTTLS."

/** `handedOver`: the whole message had been given to the mail server when it broke */
export function failureOf(error: unknown, handedOver: boolean): SendFailure {
  const e = error as SmtpError
  const fail = (kind: FailureKind, message: string, outage?: boolean) => new SendFailure(kind, message, text(e), outage)
  if (e.responseCode) {
    const said = `Máy chủ mail trả lời: ${text(e).replace(/^.*?(?=\b[45]\d\d[ -])/, "").slice(0, 160)}`
    const mine = ABOUT_THE_EMAIL.includes(e.command ?? "")
    if (e.responseCode < 500) return fail("later", said, !mine)
    if (DAILY_LIMIT.test(said)) return fail("later", `Đã hết lượt gửi trong ngày. ${said}`, true)
    if (e.code === "EAUTH") return fail("setup", "Máy chủ mail không nhận tên đăng nhập hoặc mật khẩu này.")
    // Almost always a sender address or a domain that is not allowed to send yet
    if (e.command === "MAIL FROM") return fail("setup", `Máy chủ mail không cho gửi từ địa chỉ này. ${said}`)
    if (!mine) return fail("setup", said)
    return fail("refused", e.command === "RCPT TO" ? `Địa chỉ người nhận bị từ chối. ${said}` : said)
  }
  if (handedOver) return fail("uncertain", "Mất kết nối giữa lúc gửi nên không rõ mail đã đi chưa.")
  if (e.code === "EAUTH") return fail("setup", "Máy chủ mail không nhận tên đăng nhập hoặc mật khẩu này.")
  if (e.code === "EDNS") return fail("setup", "Không tìm thấy máy chủ mail này. Hãy kiểm tra lại tên máy chủ.")
  if (e.code === "ETLS") return fail("setup", TLS)
  if (e.code === "EENVELOPE") return fail("refused", "Địa chỉ email người nhận không hợp lệ.")
  if (neverConnected(e)) return fail("setup", "Không kết nối được máy chủ mail. Hãy kiểm tra tên máy chủ, cổng và tường lửa của máy chủ web.")
  return fail("later", "Máy chủ mail ngắt kết nối trước khi nhận mail.", true)
}
