import { SMTPServer, type SMTPServerOptions } from "smtp-server"

export interface Received {
  from: string
  to: string[]
  raw: string
}

/** A mail server on this machine that delivers nothing and keeps what it was given */
export async function startSmtp(options: SMTPServerOptions & { onRaw?: (mail: Received) => Error | null } = {}) {
  const mails: Received[] = []
  const { onRaw, ...rest } = options
  const server = new SMTPServer({
    authOptional: true, disabledCommands: ["STARTTLS"], logger: false, disableReverseLookup: true,
    onAuth: ({ username, password }, _session, done) =>
      username === "shop" && password === "right" ? done(null, { user: username }) : done(new Error("Invalid login")),
    onData: (stream, session, done) => {
      const parts: Buffer[] = []
      stream.on("data", (c: Buffer) => parts.push(c))
      stream.on("end", () => {
        const { mailFrom, rcptTo } = session.envelope
        const mail = { from: mailFrom ? mailFrom.address : "", to: rcptTo.map((r) => r.address), raw: Buffer.concat(parts).toString("utf8") }
        const refusal = onRaw?.(mail) ?? null
        if (!refusal) mails.push(mail)
        done(refusal)
      })
    },
    allowInsecureAuth: true,
    ...rest,
  })
  server.on("error", () => undefined)
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready))
  const address = server.server.address()
  const port = typeof address === "object" && address ? address.port : 0
  return { port, mails, stop: () => new Promise<void>((done) => server.close(() => done())) }
}
