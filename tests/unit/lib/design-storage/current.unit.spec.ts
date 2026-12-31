import { container } from "@medusajs/framework"
import { designKeyOf, forgetDesignStorage, getDesignStorage, readDesignFile } from "../../../../src/lib/design-storage/current"
import { ShopStorage } from "../../../../src/lib/design-storage/shop-storage"

const service = { describe: jest.fn(), read: jest.fn() }
const row = (name: string, updated_at: string) => ({
  value: { bucket: { provider: "s3", endpoint: "https://s3.example", name, region: "auto", public_url: `https://${name}.example` }, checked: true, previous: [] },
  secrets: {}, locked: false, updated_at,
})
let now = 1_000_000

beforeEach(() => {
  jest.spyOn(container, "resolve").mockImplementation(() => service as never)
  jest.spyOn(Date, "now").mockImplementation(() => now)
  service.describe.mockReset().mockResolvedValue(row("one", "t1"))
  service.read.mockReset().mockResolvedValue({ secrets: { access_key_id: "k", secret_access_key: "s" } })
  forgetDesignStorage()
})
afterEach(() => jest.restoreAllMocks())

describe("getDesignStorage", () => {
  it("asks the database once for many requests", async () => {
    const all = await Promise.all([getDesignStorage(), getDesignStorage(), getDesignStorage()])
    await getDesignStorage()
    expect(new Set(all).size).toBe(1)
    expect(service.describe).toHaveBeenCalledTimes(1)
  })

  it("sees another instance's change after ten seconds, and keeps its clients when nothing changed", async () => {
    const first = await getDesignStorage()
    now += 11_000
    expect(await getDesignStorage()).toBe(first)
    service.describe.mockResolvedValue(row("two", "t2"))
    expect(await getDesignStorage()).toBe(first)
    now += 11_000
    expect((await getDesignStorage()).plan.bucket?.bucket).toBe("two")
  })

  it("uses a change made here at once, even when an older read is still under way", async () => {
    let finish: (v: unknown) => void = () => undefined
    service.describe.mockReturnValueOnce(new Promise((r) => (finish = r)))
    const slow = getDesignStorage()
    forgetDesignStorage()
    service.describe.mockResolvedValue(row("two", "t2"))
    expect((await getDesignStorage()).plan.bucket?.bucket).toBe("two")
    finish(row("one", "t1"))
    await slow
    expect((await getDesignStorage()).plan.bucket?.bucket).toBe("two")
  })

  it("keeps what it has when the database fails, but does not guess without it", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined)
    const first = await getDesignStorage()
    now += 11_000
    service.describe.mockRejectedValue(new Error("db down"))
    expect(await getDesignStorage()).toBe(first)
    forgetDesignStorage()
    await expect(getDesignStorage()).rejects.toThrow("db down")
  })

  it("looks again before it calls a file or an address unknown", async () => {
    const first = await getDesignStorage()
    jest.spyOn(first, "get").mockResolvedValue(null)
    now += 2_000
    service.describe.mockResolvedValue(row("two", "t2"))
    expect(await designKeyOf("https://two.example/designs/ece4b0c2-b387/front.png")).toBe("designs/ece4b0c2-b387/front.png")

    const second = await getDesignStorage()
    jest.spyOn(second, "get").mockResolvedValue(Buffer.from("new"))
    expect((await readDesignFile("designs/ece4b0c2-b387/front.png"))?.toString()).toBe("new")
  })

  it("tries the newest settings when the ones it has are refused, and otherwise reports the refusal", async () => {
    const key = "designs/ece4b0c2-b387/front.png"
    const first = await getDesignStorage()
    jest.spyOn(first, "get").mockRejectedValue(new Error("InvalidAccessKeyId"))
    now += 2_000
    await expect(readDesignFile(key)).rejects.toThrow("InvalidAccessKeyId")

    service.describe.mockResolvedValue(row("two", "t2"))
    const read = jest.spyOn(ShopStorage.prototype, "get").mockResolvedValue(Buffer.from("new"))
    now += 2_000
    expect((await readDesignFile(key))?.toString()).toBe("new")
    expect(read).toHaveBeenCalledTimes(1)
  })
})
