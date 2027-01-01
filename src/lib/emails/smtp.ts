import { isIP } from "node:net"
import { createTransport } from "nodemailer"
import { failureOf, SendFailure, TLS } from "./failures"
import { checkedAddress } from "./mail-host"
import type { Smtp } from "./settings"

export { SendFailure }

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

/** An account, and the address of its server when that had to be checked first */
export interface Mailbox {
  smtp: Smtp
  password: string
  address: string | null
}

export const openMailbox = async (smtp: Smtp, password: string): Promise<Mailbox> => ({ smtp, password, address: await checkedAddress(smtp.host) })

const quiet = () => undefined

function transportFor({ smtp, password, address }: Mailbox, onHandedOver: () => void = quiet) {
  // The library has no event for it, but it reports the message as the last line when all of it is written
  const info = (entry: unknown) => {
    if ((entry as { tnx?: string } | null)?.tnx === "message") onHandedOver()
  }
  return createTransport({
    host: address ?? smtp.host, ...(address && !isIP(smtp.host) ? { tls: { servername: smtp.host } } : {}),
    logger: { level: quiet, trace: quiet, debug: quiet, info, warn: quiet, error: quiet, fatal: quiet }, port: smtp.port,
    secure: smtp.security === "tls", requireTLS: smtp.security === "starttls", ignoreTLS: smtp.security === "none",
    auth: smtp.user ? { user: smtp.user, pass: password } : undefined,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000, dnsTimeout: 10_000,
    disableFileAccess: true, disableUrlAccess: true,
  })
}

/** Connects and signs in, and sends nothing */
export async function checkSmtp(smtp: Smtp, password: string): Promise<void> {
  const transport = transportFor(await openMailbox(smtp, password))
  try {
    await transport.verify()
  } catch (e) {
    const failure = failureOf(e, false)
    // Hanging up without a word is how most servers answer the wrong kind of encryption
    throw failure.kind === "later" && !(e as { responseCode?: number }).responseCode ? new SendFailure("setup", `Máy chủ mail ngắt kết nối giữa chừng. ${TLS}`, failure.detail) : failure
  } finally {
    transport.close()
  }
}

export async function sendMessage(mailbox: Mailbox, message: Message): Promise<void> {
  let handedOver = false
  const transport = transportFor(mailbox, () => {
    handedOver = true
  })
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
    throw failureOf(e, handedOver)
  } finally {
    transport.close()
  }
}
