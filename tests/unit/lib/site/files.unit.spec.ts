import { adminPicture, isSiteFileName, isSiteFileUrl } from "../../../../src/lib/site/file-names"
import { siteImageProblem } from "../../../../src/lib/site/files"

const ID = "3f0c5f0e-8a53-4f0f-9a35-0f5c1a6b7d21"
const none = Buffer.alloc(0)

describe("uploaded pictures", () => {
  it("only knows names of its own making", () => {
    expect(isSiteFileName(`${ID}.png`)).toBe(true)
    for (const name of [`${ID}.svg`, `../${ID}.png`, "a.png", `${ID}.png/x`, `${ID}.png\n`]) expect(isSiteFileName(name)).toBe(false)
    expect(isSiteFileUrl(`https://evil.example/api/site-files/${ID}.png`)).toBe(false)
    expect(adminPicture(`/api/site-files/${ID}.png`)).toBe(`/site-files/${ID}.png`)
  })

  it("refuses SVG by name, and anything that is no picture", () => {
    expect(siteImageProblem("logo", null, Buffer.from('<?xml version="1.0"?><svg onload="x">'))).toMatch(/SVG/)
    expect(siteImageProblem("logo", null, Buffer.from("<html>"))).toMatch(/không phải ảnh/)
  })

  it("holds each use to its own rules", () => {
    expect(siteImageProblem("logo", { type: "webp", width: 400, height: 100 }, none)).toBeNull()
    expect(siteImageProblem("favicon", { type: "webp", width: 192, height: 192 }, none)).toMatch(/PNG/)
    expect(siteImageProblem("favicon", { type: "png", width: 192, height: 100 }, none)).toMatch(/vuông/)
    expect(siteImageProblem("share", { type: "jpg", width: 300, height: 200 }, none)).toMatch(/nhỏ quá/)
    expect(siteImageProblem("content", { type: "jpg", width: 9000, height: 200 }, none)).toMatch(/lớn quá/)
  })
})
