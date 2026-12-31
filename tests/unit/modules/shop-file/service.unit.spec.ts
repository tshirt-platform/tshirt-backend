import type { Logger } from "@medusajs/framework/types"
import { createServer, type IncomingMessage, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { planStorage, type StoragePlan } from "../../../../src/lib/design-storage/plan"

let plan: StoragePlan
jest.mock("../../../../src/lib/design-storage/current", () => ({ getDesignStorage: async () => ({ plan }) }))

import { plainName } from "../../../../src/modules/shop-file/file-names"
import ShopFileProvider from "../../../../src/modules/shop-file/service"

const BUCKET = { S3_BUCKET_NAME: "b", S3_PUBLIC_URL: "https://pub.example", AWS_ACCESS_KEY_ID: "k", AWS_SECRET_ACCESS_KEY: "s" }
const photo = { filename: "ao.png", mimeType: "image/png", content: Buffer.from("png").toString("base64"), access: "public" as const }
const provider = new ShopFileProvider({ logger: { error: jest.fn() } as unknown as Logger })

describe("ShopFileProvider", () => {
  // Medusa's provider brings its own copy of the S3 client, so the bucket is a server that notes what it is sent
  let bucket: Server
  let seen: IncomingMessage[] = []
  let refusal = ""
  const use = () => {
    plan = planStorage(null, { ...BUCKET, S3_ENDPOINT: `http://127.0.0.1:${(bucket.address() as AddressInfo).port}` })
  }
  beforeAll(async () => {
    bucket = createServer((req, res) => {
      seen.push(req)
      req.resume().on("end", () => {
        res.statusCode = refusal ? 403 : 200
        res.end(refusal && `<Error><Code>${refusal}</Code><Message>no</Message></Error>`)
      })
    })
    await new Promise<void>((done) => bucket.listen(0, "127.0.0.1", done))
  })
  afterAll(() => bucket.close())

  it("puts a photo in the shop's bucket, without the access rule R2 does not know", async () => {
    use()
    const file = await provider.upload(photo)
    expect(file.url).toMatch(/^https:\/\/pub\.example\/uploads\/ao-\w+\.png$/)
    expect(seen).toHaveLength(1)
    expect(seen[0].method).toBe("PUT")
    expect(seen[0].url).toMatch(/^\/b\/uploads\/ao-/)
    expect(seen[0].headers["content-type"]).toBe("image/png")
    expect(seen[0].headers["x-amz-acl"]).toBeUndefined()
    expect(Object.keys(seen[0].headers).join()).not.toMatch(/checksum/)
  })

  it("tells the admin why a photo was refused", async () => {
    use()
    seen = []
    refusal = "SignatureDoesNotMatch"
    await expect(provider.upload(photo)).rejects.toThrow(/Secret Access Key không đúng/)
  })

  it("follows a change, and says what to do without storage in production", async () => {
    plan = planStorage(null, { NODE_ENV: "production" })
    await expect(provider.upload(photo)).rejects.toThrow(/Cài đặt > Lưu trữ file/)
  })
})

describe("plainName", () => {
  const wire = (name: string) => Buffer.from(name, "utf8").toString("latin1")
  it("makes a readable address out of a Vietnamese file name", () => {
    expect(plainName(wire("Áo thun đẹp (1).png"))).toBe("Ao-thun-dep-1-.png")
    expect(plainName("Áo đỏ.png")).toBe("Ao-do.png")
    expect(plainName("báo cáo/衣.png")).toBe("bao-cao/file.png")
    expect(plainName("1700-product-exports.csv")).toBe("1700-product-exports.csv")
    expect(plainName(wire("衣.png"))).toBe("file.png")
  })
})
