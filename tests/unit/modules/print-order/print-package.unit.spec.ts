import { strFromU8, strToU8, unzipSync } from "fflate"
import { buildPrintPackage } from "../../../../src/modules/print-order/print-package"
import { readPrintFiles } from "../../../../src/modules/print-order/render-files"
import type { Sharpen } from "../../../../src/modules/print-order/drawn-pictures"
import { job, renderZip, report } from "./fixtures"

const context = { orderNo: "1001", title: "T-shirt Basic", config: null }
const plain = JSON.stringify({ objects: [{ type: "lettering" }] })
const fetchFile = jest.fn(async (url: string) => strToU8(url.endsWith(".json") ? plain : `bytes of ${url}`))
const sharpen = jest.fn(async (): ReturnType<Sharpen> => ({ artwork: strToU8("SHARP"), problem: null }))
const renderFiles = jest.fn(async () => readPrintFiles(renderZip()))
const build = (over: Partial<Parameters<typeof buildPrintPackage>[0]> = {}) =>
  buildPrintPackage({ context, place: { item_no: 1, group: null }, job, fetchFile, renderFiles, sharpen, ...over })

beforeEach(() => jest.clearAllMocks())

describe("buildPrintPackage", () => {
  it("holds the print files, the proof, the spec and the work order", async () => {
    const pkg = await build()
    const files = unzipSync(pkg.bytes)
    expect(pkg).toMatchObject({ fileName: "order_1001-item1-front-dtg.zip", warningCount: 0, processed: true })
    expect(Object.keys(files).sort()).toEqual(["1001-1-L-BLK01-front.png", "proof-front.jpg", "spec.json", "workorder.html"])
    expect(strFromU8(files["1001-1-L-BLK01-front.png"])).toBe("INK")
    expect(JSON.parse(strFromU8(files["spec.json"])).prints[0].print_size_mm).toEqual({ width: 150, height: 68 })
  })

  it("asks the renderer for what the order and the chosen method need", async () => {
    const pkg = await build({ method: "vinyl" })
    expect(pkg.fileName).toBe("order_1001-item1-front-vinyl.zip")
    expect(renderFiles).toHaveBeenCalledWith(expect.any(Uint8Array), {
      method: "vinyl", dpi: 300, frame_mm: { width: 350, height: 500 }, garment_hex: "#1A1A1A", underbase: false,
      min_line_mm: 1.5, max_colors: 3, name: "1001-1-L-BLK01-front",
    })
  })

  it("still goes out with the customer's file when the renderer is down", async () => {
    const warn = jest.fn()
    const pkg = await build({ renderFiles: async () => { throw new Error("fetch failed") }, logger: { warn } })
    const files = unzipSync(pkg.bytes)
    expect(pkg).toMatchObject({ processed: false, warningCount: 1 })
    expect(strFromU8(files["1001-1-L-BLK01-front-original.png"])).toBe("bytes of https://s3/front.png")
    expect(JSON.parse(strFromU8(files["spec.json"])).prints[0].print_size_mm).toBeNull()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("fetch failed"))
  })

  const scene = JSON.stringify({
    objects: [{ type: "Image", drawn: true, src: "embedded:0", left: 400, top: 300, width: 1024, height: 1024 }],
    images: { 0: "data:image/png;base64,AAAA" },
  })
  const withPicture = async (url: string) => strToU8(url.endsWith(".json") ? scene : "SOFT")

  it("makes the print files from the sharpened AI pictures", async () => {
    const pkg = await build({ fetchFile: withPicture })
    expect(sharpen).toHaveBeenCalledWith(strToU8("SOFT"), expect.objectContaining({ bytes: new Uint8Array(3) }), expect.any(Number))
    expect(renderFiles).toHaveBeenCalledWith(strToU8("SHARP"), expect.anything())
    expect(pkg.warningCount).toBe(0)
  })

  it("goes out with a warning when they could not be sharpened", async () => {
    const warn = jest.fn()
    const pkg = await build({ fetchFile: withPicture, sharpen: async () => { throw new Error("busy") }, logger: { warn } })
    expect(renderFiles).toHaveBeenCalledWith(strToU8("SOFT"), expect.anything())
    expect(JSON.parse(strFromU8(unzipSync(pkg.bytes)["spec.json"])).warnings).toEqual([expect.objectContaining({ code: "not_sharpened" })])
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("busy"))
  })

  it.each([["lettering_unsure"], ["outline_soft"], ["not_sharpened"]] as const)("passes on that it is %s", async (problem) => {
    const pkg = await build({ fetchFile: withPicture, sharpen: async (artwork) => ({ artwork, problem }) })
    expect(JSON.parse(strFromU8(unzipSync(pkg.bytes)["spec.json"])).warnings).toEqual([expect.objectContaining({ code: problem })])
  })

  it("does not speak of AI pictures when the design cannot be read", async () => {
    const pkg = await build({ fetchFile: async (url) => strToU8(url.endsWith(".json") ? "{" : "SOFT") })
    expect(JSON.parse(strFromU8(unzipSync(pkg.bytes)["spec.json"])).warnings).toEqual([
      expect.objectContaining({ code: "scene_unreadable", problem: expect.not.stringContaining("AI") }),
    ])
  })

  it("does not call the renderer without a recorded size", async () => {
    const pkg = await build({ job: { ...job, placement: null } })
    expect(renderFiles).not.toHaveBeenCalled()
    expect(Object.keys(unzipSync(pkg.bytes))).toContain("1001-1-L-BLK01-front-original.png")
  })

  it("puts the customer's file in when there was nothing to print in it", async () => {
    const empty = { ...report, ink_mm: null, files: [], warnings: [{ code: "empty", value: null }] }
    const pkg = await build({ renderFiles: async () => readPrintFiles(renderZip(empty, {})) })
    expect(Object.keys(unzipSync(pkg.bytes))).toContain("1001-1-L-BLK01-front-original.png")
    expect(pkg.processed).toBe(false)
    const mirrored = await build({ method: "vinyl", renderFiles: async () => readPrintFiles(renderZip(empty, {})) })
    expect(JSON.parse(strFromU8(unzipSync(mirrored.bytes)["spec.json"])).prints[0]).toMatchObject({ processed: false, mirrored: false })
  })

  it("survives a missing proof but not a missing artwork", async () => {
    const without = (part: string) => async (url: string) => {
      if (url.endsWith(part)) throw new Error("gone")
      return strToU8(url.endsWith(".json") ? plain : "x")
    }
    const pkg = await build({ fetchFile: without(".jpg") })
    expect(Object.keys(unzipSync(pkg.bytes))).not.toContain("proof-front.jpg")
    expect(pkg.warningCount).toBe(1)
    await expect(build({ fetchFile: without(".png") })).rejects.toThrow("gone")
  })
})
