import { createPageSchema } from "../../../../src/api/admin/content-pages/validators"
import { SITE_DEFAULTS } from "../../../../src/lib/site/defaults"
import { parseMarkdown } from "../../../../src/lib/site/markdown/blocks"
import { markdownProblem } from "../../../../src/lib/site/markdown-check"
import { fillPlaceholders, PAGE_PLACEHOLDERS } from "../../../../src/lib/site/placeholders"
import { GAP, STARTER_PAGES } from "../../../../src/lib/site/starter-pages"

const facts = { name: "Tiệm *A*", contact: { ...SITE_DEFAULTS.contact, phone: "0912 345 678", zalo: "0912 345 678" }, delivery: { min_days: 3, max_days: 5 } }

describe("details filled into a page", () => {
  it("fills in what is known and drops lines that ask for what is not", () => {
    expect(fillPlaceholders("Gọi {dien_thoai}\nThư {email}\n{khac}", facts)).toBe("Gọi [0912 345 678](tel:0912345678)\n{khac}")
    expect(fillPlaceholders("Giao trong {ngay_giao}", facts)).toBe("Giao trong 3-5 ngày làm việc")
  })

  it("drops a heading that is left with nothing under it", () => {
    expect(fillPlaceholders("Chào\n\n## Mạng xã hội\n\n- {facebook}\n\n## Khác\n\nx", facts)).toBe("Chào\n\n## Khác\n\nx")
  })

  it("keeps marks in a name from being read as markdown", () => expect(fillPlaceholders("{ten_cua_hang}", facts)).toBe("Tiệm \\*A\\*"))

  it("only makes links that are allowed", () => {
    const contact = { ...facts.contact, email: "a@b.vn", facebook: "https://facebook.com/a(b)" }
    for (const { name } of PAGE_PLACEHOLDERS) expect(markdownProblem(fillPlaceholders(`{${name}}`, { ...facts, contact }))).toBeNull()
  })
})

describe("the pages a shop starts with", () => {
  it("can all be saved again from the admin", () => {
    for (const { id: _id, ...page } of STARTER_PAGES) expect(createPageSchema.safeParse(page).error?.issues ?? []).toEqual([])
  })

  it("shows customers none that still has gaps", () => {
    for (const p of STARTER_PAGES) expect(p.published && p.body.includes(GAP)).toBe(false)
    expect(STARTER_PAGES.filter((p) => p.published).map((p) => p.slug).sort()).toEqual(["chinh-sach-bao-mat", "lien-he"])
  })
})

describe("the preview", () => {
  it("never makes a link or a picture out of an address that is not allowed", () => {
    const read = JSON.stringify(parseMarkdown("[a](javascript:alert(1)) ![b](data:x) <script>x</script>"))
    expect(read).not.toMatch(/"(link|image)"/)
  })
})
