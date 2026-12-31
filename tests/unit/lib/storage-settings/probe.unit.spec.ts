import { ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { probeBucket, probeStorage } from "../../../../src/lib/storage-settings/probe"
import { explainPublicStatus, explainS3Error } from "../../../../src/lib/storage-settings/problems"

const settings = { bucket: "b", region: "auto", endpoint: "https://s3.example", publicUrl: "https://pub.example", accessKeyId: "k", secretAccessKey: "s" }
const fail = (name: string, status: number, message = "") => Object.assign(new Error(message), { name, $metadata: { httpStatusCode: status } })

describe("explainS3Error", () => {
  // R2's names and statuses as Cloudflare documents them, then those of Amazon and MinIO
  it.each([
    [fail("Unauthorized", 401), "access_key_id"],
    [fail("InvalidArgument", 400, "Credential access key has length 5, should be 32"), "access_key_id"],
    [fail("InvalidAccessKeyId", 403), "access_key_id"],
    [fail("SignatureDoesNotMatch", 403), "secret_access_key"],
    [fail("AccessDenied", 403), "bucket"],
    [fail("NoSuchBucket", 404), "bucket"],
    [fail("PermanentRedirect", 301), "region"],
    [Object.assign(new Error("getaddrinfo ENOTFOUND x"), { code: "ENOTFOUND" }), "endpoint"],
    [Object.assign(new Error("handshake failure"), { code: "EPROTO" }), "endpoint"],
    [fail("SlowDown", 503), null],
    ["odd", null],
  ])("%s points at %s", (error, field) => {
    const problem = explainS3Error(error)
    expect(problem.field).toBe(field)
    expect(problem.message.length).toBeGreaterThan(20)
  })
})

describe("probeStorage", () => {
  let stored = ""
  const send = jest.fn()
  const client = { send, destroy: jest.fn() } as unknown as S3Client
  const page = jest.spyOn(global, "fetch")
  beforeEach(() => {
    send.mockReset().mockImplementation(async (command: unknown) => {
      if (command instanceof PutObjectCommand) stored = String(command.input.Body)
      return { Body: { transformToString: async () => stored } }
    })
    page.mockReset().mockImplementation(async () => new Response(stored))
  })
  afterAll(() => page.mockRestore())
  const states = (r: Awaited<ReturnType<typeof probeStorage>>) => r.steps.map((s) => s.state)

  it("stores, reads, opens and removes a file", async () => {
    const result = await probeStorage(settings, client)
    expect(result).toMatchObject({ ok: true, problem: null })
    expect(states(result)).toEqual(["ok", "ok", "ok", "ok", "ok"])
    expect(page.mock.calls[0][0]).toMatch(/^https:\/\/pub\.example\/connection-test\//)
  })

  it("stops when nothing can be written", async () => {
    send.mockRejectedValue(fail("NoSuchBucket", 404))
    expect(states(await probeStorage(settings, client))).toEqual(["failed", "skipped", "skipped", "skipped", "skipped"])
  })

  it.each([true, false])("finds out whether the bucket's name goes behind the host: %s", async (works) => {
    const styles: boolean[] = []
    const spy = jest.spyOn(S3Client.prototype, "send").mockImplementation(async function (this: S3Client, command: unknown) {
      const style = Boolean(this.config.forcePathStyle)
      styles.push(style)
      if (style !== works) throw fail("NoSuchBucket", 404)
      return send(command)
    } as never)
    expect(await probeBucket({ ...settings, pathStyle: true })).toMatchObject({ pathStyle: works, result: { ok: true } })
    expect(styles[0]).toBe(true)
    spy.mockRestore()
  })

  it("notices a key that may not list, and still removes its file", async () => {
    send.mockImplementation(async (command: unknown) => {
      if (command instanceof ListObjectsV2Command) throw fail("AccessDenied", 403)
      if (command instanceof PutObjectCommand) stored = String(command.input.Body)
      return { Body: { transformToString: async () => stored } }
    })
    const result = await probeStorage(settings, client)
    expect(result.ok).toBe(false)
    expect(states(result)).toEqual(["ok", "ok", "failed", "ok", "ok"])
  })

  it("cleans up even when the public address is wrong", async () => {
    page.mockImplementation(async () => new Response("<html>another site</html>"))
    const result = await probeStorage(settings, client)
    expect(states(result)).toEqual(["ok", "ok", "ok", "failed", "ok"])
    expect(result.problem?.message).toMatch(/trang khác/)
  })

  it.each([[401, /chưa mở công khai/], [403, /chưa mở công khai/], [404, /không thấy file/], [302, /chuyển sang/], [500, /500/]])(
    "explains a public answer of %s", (status, text) => expect(explainPublicStatus(status).message).toMatch(text)
  )
})
