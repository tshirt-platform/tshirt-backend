import { readForm, storageFormSchema } from "../../../../src/lib/storage-settings/form"
import { isPrivateAddress, isPrivateHost } from "../../../../src/lib/public-host"

jest.mock("node:dns/promises", () => ({
  lookup: async (host: string) => [{ address: host === "inside.example" ? "10.0.0.8" : "93.184.216.34" }],
}))

const ID = "0123456789abcdef0123456789abcdef"
const r2 = { provider: "r2", endpoint: ID, bucket: "ao-in", public_url: "https://pub-x.r2.dev", access_key_id: "k", secret_access_key: "s" }
const read = (over: Record<string, unknown> = {}, production = true) => readForm(storageFormSchema.parse({ ...r2, ...over }), production)

describe("readForm", () => {
  it("builds R2's address from the account id, or takes the one Cloudflare shows with the bucket behind it", async () => {
    const endpoint = `https://${ID}.r2.cloudflarestorage.com`
    for (const typed of [ID, ` ${ID.toUpperCase()} `, `${endpoint}/ao-in`, `${ID}.r2.cloudflarestorage.com`]) {
      const { bucket, errors } = await read({ endpoint: typed })
      expect(errors).toEqual({})
      expect(bucket).toEqual({ provider: "r2", endpoint, name: "ao-in", region: "auto", public_url: "https://pub-x.r2.dev", path_style: true })
    }
  })

  it("gives R2 its only region, whatever was typed for Amazon before", async () => {
    expect((await read({ region: "ap-southeast-1" })).bucket.region).toBe("auto")
  })

  it("accepts a public address without https:// and with a slash at the end", async () => {
    expect((await read({ public_url: "files.tenshop.vn/anh/" })).bucket.public_url).toBe("https://files.tenshop.vn/anh")
  })

  it.each([
    ["http://files.example.com", /https/], ["https://localhost", /nội bộ/], ["https://192.168.1.4", /nội bộ/], ["https://[::1]", /nội bộ/],
    ["https://minio", /nội bộ/], ["https://2130706433", /nội bộ/], ["https://inside.example", /nội bộ/], ["https://u:p@files.example.com", /đăng nhập/],
    [`https://${ID}.r2.cloudflarestorage.com`, /S3 API/], ["", /Hãy nhập/], ["https://", /không đúng dạng/],
  ])("refuses the public address %s in production", async (public_url, reason) => {
    expect((await read({ public_url })).errors.public_url).toMatch(reason)
  })

  it.each(["https://169.254.169.254", "http://s3.example.com", "https://inside.example"])("refuses the server address %s in production", async (endpoint) => {
    expect((await read({ provider: "s3", endpoint, region: "x" })).errors.endpoint).toBeTruthy()
  })

  it("allows a server on this machine in development", async () => {
    expect((await read({ provider: "s3", endpoint: "http://localhost:9100", public_url: "http://localhost:9100/b" }, false)).errors).toEqual({})
  })

  it("lets Amazon do without addresses, but not without a region", async () => {
    const amazon = { provider: "s3", endpoint: "", public_url: "" }
    expect((await read(amazon)).errors).toEqual({ region: expect.any(String) })
    expect((await read({ ...amazon, region: "ap-southeast-1" })).errors).toEqual({})
  })

  it("spots a wrong bucket name and a key with a space in it", async () => {
    expect(Object.keys((await read({ bucket: "Ao In", secret_access_key: "a b" })).errors)).toEqual(["bucket", "secret_access_key"])
  })
})

describe("private hosts", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.31.0.1", "100.64.0.1", "0.0.0.0", "::1", "::", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "::ffff:7f00:1"])("%s is private", (ip) =>
    expect(isPrivateAddress(ip)).toBe(true))
  it.each(["8.8.8.8", "172.32.0.1", "2606:4700::1111"])("%s is public", (ip) => expect(isPrivateAddress(ip)).toBe(false))
  it("judges names", () => {
    expect(["localhost", "db.internal", "a.localhost.", "minio"].every(isPrivateHost)).toBe(true)
    expect(["files.tenshop.vn", "local.example.com"].some(isPrivateHost)).toBe(false)
  })
})
