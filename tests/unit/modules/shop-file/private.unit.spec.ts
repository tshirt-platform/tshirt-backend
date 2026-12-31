import type { Logger } from "@medusajs/framework/types"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { planStorage } from "../../../../src/lib/design-storage/plan"
import { ShopStorage } from "../../../../src/lib/design-storage/shop-storage"

let storage: ShopStorage
jest.mock("../../../../src/lib/design-storage/current", () => ({
  getDesignStorage: async () => storage,
  openStoredFile: (key: string) => storage.open(key),
}))

import ShopFileProvider from "../../../../src/modules/shop-file/service"

const logger = { error: jest.fn() }
const provider = new ShopFileProvider({ logger: logger as unknown as Logger })
const ROWS = "id,email\n1,khach@example.com\n"

/** Just enough of S3 to store, read and remove whole files */
describe("what is not meant for customers", () => {
  const files = new Map<string, Buffer>()
  const sent: { url: string; cache?: string }[] = []
  let refuse = false
  let server: Server
  beforeAll(async () => {
    process.env.JWT_SECRET = "a-secret-for-the-private-file-tests"
    server = createServer(async (req, res) => {
      const url = (req.url ?? "").split("?")[0]
      const body = Buffer.concat(await req.toArray())
      if (refuse) return res.writeHead(403).end("<Error><Code>AccessDenied</Code></Error>")
      if (req.method === "PUT") {
        files.set(url, body)
        sent.push({ url, cache: req.headers["cache-control"] })
        return res.writeHead(200, { etag: '"x"' }).end()
      }
      if (req.method === "DELETE") return res.writeHead(204).end(void files.delete(url))
      const found = files.get(url)
      if (!found) return res.writeHead(404).end(req.method === "HEAD" ? undefined : "<Error><Code>NoSuchKey</Code></Error>")
      res.writeHead(200, { "content-length": found.length }).end(req.method === "HEAD" ? undefined : found)
    })
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
    storage = new ShopStorage(planStorage(null, {
      NODE_ENV: "production", S3_BUCKET_NAME: "b", S3_PUBLIC_URL: "https://pub.example", S3_FORCE_PATH_STYLE: "true",
      S3_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, AWS_ACCESS_KEY_ID: "k", AWS_SECRET_ACCESS_KEY: "s",
    }))
  })
  afterAll(() => {
    server.closeAllConnections()
    server.close()
  })
  beforeEach(() => {
    files.clear()
    sent.length = 0
    refuse = false
  })

  it("encrypts an export, which Medusa writes without saying that it is private", async () => {
    const { writeStream, promise } = await provider.getUploadStream({ filename: "1700-order-exports.csv", mimeType: "text/csv" })
    writeStream.write(ROWS)
    writeStream.end()
    const { key, url } = await promise

    expect(url).toMatch(/^\/admin\/private-files\/\d{13}-[0-9a-f]{32}.*\.bin$/)
    expect(await provider.getPresignedDownloadUrl({ fileKey: key })).toBe(url)
    expect(sent).toEqual([{ url: `/b/${key}`, cache: "private, no-store" }])
    expect(sent[0].url).not.toMatch(/order|csv/)
    expect(files.get(`/b/${key}`)?.includes("khach@example.com")).toBe(false)
    expect((await provider.getAsBuffer({ fileKey: key })).toString()).toBe(ROWS)
    await provider.delete({ fileKey: key })
    expect(files.size).toBe(0)
  })

  it("encrypts the pieces of an import, and its spreadsheet although that arrives as a public upload", async () => {
    for (const file of [
      { filename: "import-1.json", mimeType: "application/json", content: '[{"title":"Áo"}]' },
      { filename: "san-pham.csv", mimeType: "text/csv", access: "public" as const, content: Buffer.from("tên\nÁo").toString("base64") },
      { filename: "x.CSV", mimeType: "application/octet-stream", access: "public" as const, content: Buffer.from("tên\nÁo").toString("base64") },
    ]) {
      const { key } = await provider.upload(file)
      expect(key).toMatch(/^private\//)
      const read = await (await provider.getDownloadStream({ fileKey: key })).toArray()
      expect(Buffer.concat(read).toString()).toBe(file.filename.endsWith("json") ? '[{"title":"Áo"}]' : "tên\nÁo")
    }
  })

  it("leaves a photo open to customers", async () => {
    const { key } = await provider.upload({ filename: "ao.png", mimeType: "image/png", access: "public", content: Buffer.from([0x89, 1, 2]).toString("base64") })
    expect(files.get(`/b/${key}`)).toEqual(Buffer.from([0x89, 1, 2]))
    expect(await provider.getPresignedDownloadUrl({ fileKey: key })).toBe(`https://pub.example/${key}`)
    await expect(provider.getAsBuffer({ fileKey: "uploads/none.png" })).rejects.toThrow(/Không tìm thấy/)
  })

  it("ends an export when the bucket refuses it, rather than leave it waiting for room", async () => {
    refuse = true
    const { writeStream, promise } = await provider.getUploadStream({ filename: "a.csv", mimeType: "text/csv" })
    writeStream.on("error", () => undefined)
    const writing = (async () => {
      for (let i = 0; i < 400 && !writeStream.destroyed; i++) {
        if (!writeStream.write(Buffer.alloc(64 * 1024))) {
          await new Promise<void>((done) => writeStream.once("drain", done).once("close", done))
        }
      }
      writeStream.end()
    })()
    await expect(promise).rejects.toBeDefined()
    await writing
  }, 10_000)

  it("ends the upload when the export itself fails", async () => {
    const { writeStream, promise } = await provider.getUploadStream({ filename: "a.csv", mimeType: "text/csv" })
    writeStream.on("error", () => undefined)
    writeStream.write("id\n")
    writeStream.destroy(new Error("database gone"))
    await expect(promise).rejects.toBeDefined()
    expect(files.size).toBe(0)
  }, 10_000)

  it("does not fail a removal because one place refuses", async () => {
    refuse = true
    await expect(provider.delete([{ fileKey: "uploads/a.png" }])).resolves.toBeUndefined()
    expect(logger.error).toHaveBeenCalled()
  })
})
