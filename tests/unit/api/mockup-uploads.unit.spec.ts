import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { Readable } from "node:stream"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { derivePrintArea, DEFAULT_PRINT_CONFIG_META, toGarmentMeasurements } from "@tshirt-platform/shared"
import { inferShirtType } from "../../../src/admin/lib/shirt-type"
import { forward } from "../../../src/api/admin/mockups/proxy"

const MB = 1024 * 1024

function response() {
  const res = {
    headers: {} as Record<string, string>,
    code: 0,
    body: undefined as unknown,
    setHeader(name: string, value: string) { res.headers[name] = value },
    status(code: number) { res.code = code; return res },
    json(body: unknown) { res.body = body },
    send(body: unknown) { res.body = body },
  }
  return res
}

/** An upload that does not say how long it is */
function upload(megabytes: number): MedusaRequest {
  function* chunks() {
    for (let i = 0; i < megabytes; i++) yield Buffer.alloc(MB)
  }
  return Object.assign(Readable.from(chunks()), {
    headers: { "content-type": "multipart/form-data; boundary=x" },
  }) as unknown as MedusaRequest
}

describe("mockup proxy against a real upstream", () => {
  let server: Server
  let received = 0

  beforeAll(async () => {
    server = createServer((req, res) => {
      if (req.url?.startsWith("/broken")) {
        res.writeHead(200, { "content-type": "image/webp", "content-length": "1000" })
        res.write("half")
        setTimeout(() => res.destroy(), 20)
        return
      }
      req.on("data", (chunk: Buffer) => (received += chunk.length))
      req.on("end", () => res.writeHead(200, { "content-type": "application/json" }).end("{}"))
      req.on("error", () => undefined)
    })
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
    process.env.RENDER_SERVICE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => {
    delete process.env.RENDER_SERVICE_URL
    server.closeAllConnections()
    server.close()
  })
  beforeEach(() => { received = 0 })

  it("passes on an upload of unknown length", async () => {
    const res = response()
    await forward(upload(3), res as unknown as MedusaResponse, "/mockups", "POST", "raw")
    expect([res.code, received]).toEqual([200, 3 * MB])
  })

  it("cuts off an upload of unknown length at the limit", async () => {
    const res = response()
    await forward(upload(80), res as unknown as MedusaResponse, "/mockups", "POST", "raw")
    expect(res.code).toBe(413)
    expect(received).toBeLessThanOrEqual(30 * MB)
  })

  it("does not let a picture that broke off be cached", async () => {
    const res = response()
    await forward({ headers: {} } as MedusaRequest, res as unknown as MedusaResponse, "/broken?v=2", "GET")
    expect(res.code).toBe(502)
    expect(res.headers["Cache-Control"]).toBeUndefined()
  })
})

describe("garment type of an unconfigured product", () => {
  it("keeps hoodies and polos out of the T-shirt's print size", () => {
    const width = (handle: string) =>
      derivePrintArea(toGarmentMeasurements({ ...DEFAULT_PRINT_CONFIG_META, shirt_type: inferShirtType(handle) }), "front").widthMm
    expect(width("ao-thun-moi")).toBe(350)
    expect(width("hoodie-zip")).toBeLessThan(300)
    expect(width("polo-nam")).toBeLessThan(300)
  })
})
