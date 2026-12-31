import { encodeWithin } from "../../../src/admin/lib/template-encode"

/** Bytes for one pixel, by type; a browser without a type writes PNG instead, as Safari does with WebP */
type Browser = Partial<Record<string, number>> & { "image/png": number; /** No file is lighter than this */ least?: number }

function canvas(browser: Browser, width: number, height: number, alpha = 255) {
  const made = {
    width, height,
    getContext: () => ({ drawImage: () => undefined, getImageData: () => ({ data: [0, 0, 0, 255, 0, 0, 0, alpha] }) }),
    toBlob(done: (b: unknown) => void, wanted: string) {
      const type = browser[wanted] ? wanted : "image/png"
      done({ type, size: Math.max(browser.least ?? 0, Math.round(made.width * made.height * browser[type]!)) })
    },
  }
  Object.assign(globalThis, { document: { createElement: () => canvas(browser, 0, 0, alpha) } })
  return made as unknown as HTMLCanvasElement
}
afterEach(() => Reflect.deleteProperty(globalThis, "document"))

const MB = 1024 * 1024
const SAFARI = { "image/png": 2, "image/jpeg": 0.3 }

describe("making a picture light enough to send", () => {
  it("leaves a light one alone", async () => {
    expect(await encodeWithin(canvas({ "image/webp": 0.2, "image/png": 2 }, 4500, 4500))).toMatchObject({ blob: { type: "image/webp" }, width: 4500 })
  })

  it("sends a photo as JPEG where the browser cannot write WebP, at full size", async () => {
    expect(await encodeWithin(canvas(SAFARI, 4500, 4500))).toMatchObject({ blob: { type: "image/jpeg" }, width: 4500, height: 4500 })
  })

  it("never gives up a clear background: such a picture gets fewer pixels", async () => {
    const made = await encodeWithin(canvas(SAFARI, 4500, 3000, 254))
    expect(made.blob.type).toBe("image/png")
    expect(made.blob.size).toBeLessThanOrEqual(10 * MB)
    expect(made.width).toBeGreaterThan(2000)
    expect(made.width / made.height).toBeCloseTo(1.5, 2)
  })

  it("says which size to use when nothing helps", async () => {
    await expect(encodeWithin(canvas({ ...SAFARI, least: 11 * MB }, 4000, 4000, 0))).rejects.toThrow(/hơn 10 MB.*cạnh dài khoảng \d+00 px/)
  })
})
