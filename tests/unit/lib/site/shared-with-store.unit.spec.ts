import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"
import { contrastProblems } from "../../../../src/lib/site/contrast"
import { contrast, deriveColors, readingPairs } from "../../../../src/lib/site/derive-colors"
import { parseMarkdown } from "../../../../src/lib/site/markdown/blocks"
import { work } from "../../../../src/lib/site/markdown/marks"
import { markdownProblem } from "../../../../src/lib/site/markdown-check"
import colors from "./derive-colors.json"
import markdown from "./markdown.fixture.json"

const SITE = path.resolve(__dirname, "../../../../src/lib/site")
const hashOf = (name: string) => createHash("sha256").update(readFileSync(path.join(SITE, name))).digest("hex")

// tshirt-store has the same two JSON files and runs the same checks on its copies
describe("the files shared with the store", () => {
  it.each(Object.entries(markdown.files))("markdown/%s is the copy tshirt-store has too (if it changed: copy it and the fixture there)", (name, hash) => {
    expect(hashOf(`markdown/${name}`)).toBe(hash)
  })
  it("derive-colors.ts is the copy tshirt-store has too (if it changed: copy it and the JSON there)", () => {
    expect(hashOf("derive-colors.ts")).toBe(colors.hash)
  })
})

describe("the preview of a text", () => {
  it.each(markdown.cases.map((c) => [c.source, c.blocks] as const))("reads %j as the store does", (source, blocks) => {
    expect(parseMarkdown(source)).toEqual(blocks)
  })

  it.each(markdown.heavy)("reads and checks twice as much of %j in twice the time", (piece) => {
    const steps = (length: number) => {
      const text = piece.repeat(Math.ceil(length / piece.length))
      work.steps = 0
      parseMarkdown(text)
      markdownProblem(text)
      return work.steps
    }
    const start = performance.now()
    const [half, whole] = [steps(25_000), steps(50_000)]
    expect(whole).toBeLessThan(half * 2.5 + 1000)
    expect(performance.now() - start).toBeLessThan(3000)
  })
})

describe("links the store would not show", () => {
  const PICTURE = "/api/site-files/0f8fad5b-d9cb-469f-a165-70867728950e.png"
  it.each(["[a][1]\n\n[1]: https://ok.example/a", "[1]: /trang/a", "> [x]: <https://a.vn>", "[x]: javascript:alert(1)", "[a](/b c)", "[a](<javascript:x>)", `[a](/${"x".repeat(700)})`, "![a ![b](https://a.vn/x)](javascript:x)"])("refuses %j", (text) => {
    expect(markdownProblem(text)).toEqual(expect.any(String))
  })
  it.each(["[a](<https://ok.example/a>)", '[a](/b "tên")', "[Lưu ý]: gọi trước", "[a][1]", `![a](<${PICTURE}>)`, "[https://x.y](https://x.y)"])("takes %j", (text) => {
    expect(markdownProblem(text)).toBeNull()
  })
})

describe("the colours the admin shows and warns about", () => {
  it.each(colors.middling)("says that the ink is not used on %s, and shows one that can be read", (background) => {
    const chosen = { ...colors.usual, ink: "#808080", background }
    const all = deriveColors(chosen)
    for (const [words, ground] of readingPairs()) expect(contrast(String(all[words]), String(all[ground]))).toBeGreaterThanOrEqual(4.5)
    expect(contrastProblems(chosen).map((p) => p.on)).toContain("background")
  })
  it("has nothing to say about colours the store uses as they are", () => {
    expect(contrastProblems(colors.usual)).toEqual([])
    expect(contrastProblems({ ink: "#ffffff", accent: "#101010", leaf: "#202020", sun: "#303030", background: "#000000" })).toEqual([])
  })
})
