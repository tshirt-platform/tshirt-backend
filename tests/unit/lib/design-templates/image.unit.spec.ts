import { readFileSync } from "node:fs"
import path from "node:path"
import { STARTERS } from "../../../../src/lib/design-templates/starters"
import { imageProblem, readImage } from "../../../../src/lib/design-templates/image"
import { jpeg, png } from "./pictures"

const asset = (key: string) => readFileSync(path.join(__dirname, "../../../../assets/design-templates", key.replace("starter/", "")))

describe("readImage", () => {
  it("reads the size of PNG and JPEG from their own bytes", () => {
    expect(readImage(png(1200, 900))).toEqual({ type: "png", width: 1200, height: 900 })
    expect(readImage(jpeg(640, 480))).toEqual({ type: "jpg", width: 640, height: 480 })
  })

  it("knows the pictures that come with the code, which are WebP, by their real size", () => {
    for (const s of STARTERS) {
      expect(readImage(asset(s.thumb_key!))?.type).toBe("webp")
      if (s.picture_key) expect(readImage(asset(s.picture_key))).toEqual({ type: "webp", width: s.picture_width, height: s.picture_height })
    }
  })

  it.each([
    ["nothing", Buffer.alloc(0)],
    ["a page", Buffer.from("<html><script>alert(1)</script></html>")],
    ["an SVG", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ["a PNG cut short", png(10, 10).subarray(0, 20)],
    ["a JPEG cut short", jpeg(10, 10).subarray(0, 6)],
    ["a picture without a size", png(0, 10)],
  ])("does not take %s for a picture", (_name, bytes) => {
    expect(readImage(bytes)).toBeNull()
  })
})

describe("imageProblem", () => {
  it("lets through what prints well and explains the rest", () => {
    expect(imageProblem("picture", { type: "png", width: 3000, height: 2000 })).toBeNull()
    expect(imageProblem("picture", null)).toMatch(/không phải ảnh/)
    expect(imageProblem("picture", { type: "png", width: 90, height: 60 })).toMatch(/nhỏ quá/)
    expect(imageProblem("picture", { type: "png", width: 200, height: 20000 })).toMatch(/lớn quá/)
    expect(imageProblem("thumb", { type: "webp", width: 1400, height: 400 })).toMatch(/lớn quá/)
  })
})
