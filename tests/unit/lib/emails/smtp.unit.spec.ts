import { createServer, type AddressInfo } from "node:net"
import { endingOf, RETRY_MINUTES } from "../../../../src/lib/emails/send"
import type { Smtp } from "../../../../src/lib/emails/settings"
import { checkSmtp, failureOf, SendFailure, sendMessage, type Message } from "../../../../src/lib/emails/smtp"
import { startSmtp } from "../../../helpers/smtp-stand-in"

const at = (port: number, over: Partial<Smtp> = {}): Smtp => ({ preset: "other", host: "127.0.0.1", port, security: "none", user: "shop", ...over })
const message = (over: Partial<Message> = {}): Message => ({
  from: { name: "Áo & Mực", address: "don@shop.example" }, to: "mai@example.com", replyTo: null,
  subject: "Đơn #1", html: "<p>x</p>", text: "x", id: "<omail_1.0@shop.example>", ...over,
})
const kindOf = (run: Promise<void>) => run.then(() => "none", (e: SendFailure) => e.kind)
const reply = (code: number) => Object.assign(new Error("Nope"), { responseCode: code })

let stop: (() => Promise<void>)[] = []
afterEach(async () => {
  await Promise.all(stop.map((s) => s()))
  stop = []
})
const smtp = async (options: Parameters<typeof startSmtp>[0] = {}) => {
  const server = await startSmtp(options)
  stop.push(server.stop)
  return server
}

describe("the mail server", () => {
  it("is asked to sign in, and told apart by a wrong password", async () => {
    const { port, mails } = await smtp()
    await expect(checkSmtp(at(port), "right")).resolves.toBeUndefined()
    await expect(checkSmtp(at(port), "wrong")).rejects.toMatchObject({ kind: "setup", message: expect.stringContaining("mật khẩu") })
    expect(mails).toHaveLength(0)
  })
  it("gets one recipient, whatever the address looks like, and no extra headers", async () => {
    const { port, mails } = await smtp()
    await sendMessage(at(port), "right", message({ subject: "Đơn\r\nBcc: all@example.com", replyTo: "chu@shop.example" }))
    await sendMessage(at(port), "right", message({ to: "a@example.com, b@example.com" })).catch(() => undefined)
    expect(mails[0].to).toEqual(["mai@example.com"])
    expect(mails.every((m) => m.to.length === 1)).toBe(true)
    const head = mails[0].raw.split("\r\n\r\n")[0]
    expect(head).not.toMatch(/^Bcc:/im)
    expect(head).toMatch(/^Message-ID: <omail_1\.0@shop\.example>/im)
    expect(head).toMatch(/^Auto-Submitted: auto-generated/im)
    expect(head).toMatch(/^Reply-To: chu@shop\.example/im)
  })
  it("decides whether trying again makes sense", async () => {
    const at4 = await smtp({ onRcptTo: (_a, _s, done) => done(reply(451)) })
    const at5 = await smtp({ onRcptTo: (_a, _s, done) => done(reply(550)) })
    const from = await smtp({ onMailFrom: (_a, _s, done) => done(reply(553)) })
    const data = await smtp({ onRaw: () => reply(554) })
    expect(await kindOf(sendMessage(at(at4.port), "right", message()))).toBe("later")
    expect(await kindOf(sendMessage(at(at5.port), "right", message()))).toBe("refused")
    expect(await kindOf(sendMessage(at(from.port), "right", message()))).toBe("setup")
    expect(await kindOf(sendMessage(at(data.port), "right", message()))).toBe("refused")
    expect(await kindOf(sendMessage(at(1), "right", message()))).toBe("setup")
    expect(await kindOf(sendMessage(at(at4.port, { security: "starttls" }), "right", message()))).toBe("setup")
  })
  it("never sends again by itself when the connection broke after the message", async () => {
    // Speaks just enough SMTP to take the message, and hangs up instead of confirming it
    const server = createServer((socket) => {
      socket.write("220 hi\r\n")
      let body = false
      socket.on("error", () => undefined)
      socket.on("data", (chunk) => {
        const said = chunk.toString()
        if (body) return said.includes("\r\n.\r\n") ? void socket.destroy() : undefined
        body = said.startsWith("DATA")
        socket.write(body ? "354 go\r\n" : "250 ok\r\n")
      })
    })
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready))
    stop.push(() => new Promise((done) => server.close(() => done())))
    const { port } = server.address() as AddressInfo
    expect(await kindOf(sendMessage(at(port, { user: "" }), "", message()))).toBe("uncertain")
  })
})

describe("after a failure", () => {
  const fail = (kind: ConstructorParameters<typeof SendFailure>[0]) => new SendFailure(kind, "x")
  it("waits longer each time and then leaves it to a person", () => {
    const waits = RETRY_MINUTES.map((_, i) => endingOf(fail("later"), i + 1, 0))
    expect(waits).toEqual(RETRY_MINUTES.map((m) => ({ state: "pending", error: "x", retryAt: new Date(m * 60_000) })))
    expect(endingOf(fail("setup"), RETRY_MINUTES.length + 1)).toEqual({ state: "failed", error: "x" })
  })
  it("does not repeat what was refused or may have arrived", () => {
    expect(endingOf(fail("refused"), 1)).toEqual({ state: "failed", error: "x" })
    expect(endingOf(fail("uncertain"), 1)).toEqual({ state: "failed", error: "x", uncertain: true })
  })
  it("takes an unknown error for a mail that may be gone", () => {
    expect(failureOf(new Error("socket hang up")).kind).toBe("uncertain")
    expect(failureOf(Object.assign(new Error("x"), { code: "ESOCKET", syscall: "connect" })).kind).toBe("setup")
  })
})
