import { Readable, Writable } from "node:stream"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

const openStoredFile = jest.fn()
jest.mock("../../../../src/lib/design-storage/current", () => ({ openStoredFile: (key: string) => openStoredFile(key) }))

import { GET } from "../../../../src/api/admin/private-files/[name]/route"
import { encryptStream } from "../../../../src/lib/private-files/cipher"
import { newPrivateName } from "../../../../src/lib/private-files/files"

class FakeResponse extends Writable {
  statusCode = 200
  headers: Record<string, string> = {}
  text = ""
  _write(chunk: Buffer, _e: string, done: () => void) {
    this.text += chunk.toString()
    done()
  }
  setHeader(name: string, value: string) {
    this.headers[name.toLowerCase()] = value
  }
  status(code: number) {
    this.statusCode = code
    return this
  }
  json(body: { message: string }) {
    this.text = body.message
  }
}

async function get(name: string) {
  const res = new FakeResponse()
  await GET({ params: { name } } as unknown as MedusaRequest, res as unknown as MedusaResponse)
  return res
}
async function sealed(id: string) {
  const stream = encryptStream(id, { filename: "đơn hàng.csv", mimeType: "text/html" })
  stream.end("id\n1")
  return Buffer.concat(await stream.toArray())
}

describe("GET /admin/private-files/:name", () => {
  beforeAll(() => {
    process.env.JWT_SECRET = "a-secret-for-the-private-file-tests"
  })
  beforeEach(() => openStoredFile.mockReset().mockResolvedValue(null))
  afterEach(() => jest.restoreAllMocks())
  const file = (now?: number) => {
    const { id, filename } = newPrivateName(now)
    return { id, name: filename.replace("private/", "") }
  }

  it("sends the decrypted file as a download that nobody keeps", async () => {
    const { id, name } = file()
    openStoredFile.mockResolvedValue(Readable.from([await sealed(id)]))
    const res = await get(name)
    expect(res.text).toBe("id\n1")
    expect(res.headers).toMatchObject({
      "cache-control": "no-store", "content-type": "application/octet-stream",
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent("đơn hàng.csv")}`,
    })
  })

  it("answers 404 for a missing, expired or made-up name, the last two without looking", async () => {
    expect((await get(file().name)).statusCode).toBe(404)
    openStoredFile.mockClear()
    for (const name of [file(Date.now() - 25 * 3600_000).name, "../designs/x/front.png", "a.bin"]) {
      expect((await get(name)).statusCode).toBe(404)
    }
    expect(openStoredFile).not.toHaveBeenCalled()
  })

  it("tells a file it cannot decrypt from a bucket that does not answer", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined)
    openStoredFile.mockResolvedValue(Readable.from([await sealed("other")]))
    expect((await get(file().name)).statusCode).toBe(410)
    openStoredFile.mockRejectedValue(new Error("silent"))
    expect((await get(file().name)).statusCode).toBe(502)
  })
})
