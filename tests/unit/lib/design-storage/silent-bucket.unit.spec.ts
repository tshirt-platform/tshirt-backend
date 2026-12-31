import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import type { Logger } from "@medusajs/framework/types"
import { planStorage } from "../../../../src/lib/design-storage/plan"
import { S3DesignStorage } from "../../../../src/lib/design-storage/s3"
import { probeBucket } from "../../../../src/lib/storage-settings/probe"
import { uploadTarget } from "../../../../src/modules/shop-file/upload-target"

/** A bucket that takes the connection and then says nothing, or stops in the middle of an answer */
describe("a bucket that goes silent", () => {
  let server: Server
  let stall = false
  let requests = 0
  const settings = () => {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    return { bucket: "b", region: "auto", endpoint: base, publicUrl: base, pathStyle: true, accessKeyId: "k", secretAccessKey: "s" }
  }
  beforeAll(async () => {
    server = createServer((req, res) => {
      requests += 1
      req.resume()
      if (stall && req.method === "GET") {
        res.writeHead(200, { "content-length": "1000" })
        res.write("a start")
      } else if (stall) req.on("end", () => res.end())
    })
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  })
  afterAll(() => {
    server.closeAllConnections()
    server.close()
  })
  beforeEach(() => {
    stall = false
    requests = 0
  })

  it("fails an upload and a read instead of waiting forever", async () => {
    const storage = new S3DesignStorage(settings(), undefined, 200)
    await expect(storage.put("designs/k/front.png", Buffer.alloc(100), "image/png")).rejects.toThrow()
    await expect(storage.get("designs/k/front.png")).rejects.toThrow()
  }, 5_000)

  it("fails a product photo and an export too, which go through Medusa's own client", async () => {
    const plan = { ...planStorage(null, { NODE_ENV: "production" }), bucket: settings() }
    const { photos, sealed } = uploadTarget(plan, { error: jest.fn() } as unknown as Logger, 200)
    await expect(photos.upload({ filename: "a.png", mimeType: "image/png", content: "aGk=" })).rejects.toThrow()
    const { writeStream, promise } = await sealed.getUploadStream({ filename: "a.bin", mimeType: "application/octet-stream" })
    writeStream.on("error", () => undefined)
    writeStream.end("hi")
    await expect(promise).rejects.toBeDefined()
  }, 5_000)

  it("fails a read that stops half-way", async () => {
    stall = true
    await expect(new S3DesignStorage(settings(), undefined, 200).get("k")).rejects.toThrow(/sent nothing/)
  }, 5_000)

  it("gives a slow reader all the time it wants", async () => {
    const slow = createServer((_req, res) => res.end(Buffer.alloc(300_000)))
    await new Promise<void>((done) => slow.listen(0, "127.0.0.1", done))
    const base = `http://127.0.0.1:${(slow.address() as AddressInfo).port}`
    const body = await new S3DesignStorage({ ...settings(), endpoint: base, publicUrl: base }, undefined, 100).open("k")
    let size = 0
    for await (const chunk of body ?? []) {
      size += (chunk as Buffer).length
      if (size < 200_000) await new Promise((r) => setTimeout(r, 150))
    }
    expect(size).toBe(300_000)
    slow.closeAllConnections()
    slow.close()
  }, 5_000)

  it("ends the connection test, and blames the address after a single try", async () => {
    const { result } = await probeBucket(settings(), 200)
    expect(result).toMatchObject({ ok: false, problem: { field: "endpoint" } })
    expect(requests).toBe(1)
  }, 5_000)

  it("ends the connection test when the file never arrives completely", async () => {
    stall = true
    const { result } = await probeBucket(settings(), 200)
    expect(result.steps.map((s) => s.state).slice(0, 2)).toEqual(["ok", "failed"])
  }, 15_000)
})
