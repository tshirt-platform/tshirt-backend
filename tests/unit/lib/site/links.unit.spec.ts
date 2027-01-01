import { isSiteHref, isTextHref } from "../../../../src/lib/site/links"
import { markdownProblem } from "../../../../src/lib/site/markdown-check"

const PICTURE = "/api/site-files/3f0c5f0e-8a53-4f0f-9a35-0f5c1a6b7d21.png"
const BAD = [
  "javascript:alert(1)", "JavaScript:alert(1)", "java\tscript:alert(1)", " javascript:alert(1)", "data:text/html,x", "vbscript:x", "file:///etc/passwd",
  "//evil.example", "/\\evil.example", "https:evil.example", "https:///evil.example", "https://user:pw@evil.example", "products", "", "https://a.vn/\"onclick=", "/a b",
]

describe("links", () => {
  it.each(["/", "/products", "/#gia", "/trang/lien-he?x=1", "https://zalo.me/0912"])("lets a menu lead to %s", (href) => expect(isSiteHref(href)).toBe(true))
  it.each([...BAD, "http://a.vn", "mailto:a@b.vn"])("does not let a menu lead to %j", (href) => expect(isSiteHref(href)).toBe(false))
  it.each(["/orders", "http://a.vn", "mailto:shop@a.vn", "tel:+84912345678"])("lets a text link to %s", (href) => expect(isTextHref(href)).toBe(true))
  it.each([...BAD, "mailto:a@b.vn?bcc=x@y.vn", "tel:abc"])("does not let a text link to %j", (href) => expect(isTextHref(href)).toBe(false))
})

describe("links inside a text", () => {
  it("accepts ordinary writing", () => {
    for (const text of ["Chào **bạn**", "[Tra cứu](/orders) và <https://a.vn>", `![ảnh](${PICTURE})`, "3 < 5 (và 7) [điền vào đây]"]) expect(markdownProblem(text)).toBeNull()
  })

  it.each([
    "[a](javascript:alert(1))", "[a]( <javascript:alert(1)>)", "[a][b]\n\n[b]: javascript:alert(1)", "<javascript:alert(1)>", "[![a](/x)](javascript:x)",
    "![a](javascript:x)", "![a](/orders)", "![a](http://a.vn/a.png)", "[a](//evil.example)", "[a]()",
  ])("refuses %j", (text) => expect(markdownProblem(text)).not.toBeNull())
})
