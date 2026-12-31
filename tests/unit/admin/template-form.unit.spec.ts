import { addedLine, clothPair, draftOf, draftProblem, matches, movedIds, readingOrder, withSize, withWords } from "../../../src/admin/lib/template-form"
import { isKnownType, pictureNotes } from "../../../src/admin/lib/template-picture"
import type { Template, TemplateLine } from "../../../src/admin/lib/templates"

const line: TemplateLine = { text: "CŨ", font: "Áp phích", color: "ink", width: 400, y: 300 }
const template = {
  id: "a", name: "Bạn bè Đà Lạt", kind: "text", cloth: "Đen", lines: [line, { ...line, text: "12A", y: 100 }], picture: null,
  is_visible: false, product_types: ["polo"], product_ids: [], thumb_version: null,
} as Template

describe("editing a template", () => {
  it("starts a copy with its own name, shown to customers", () => {
    expect(draftOf({ mode: "copy", template })).toMatchObject({ name: "Bạn bè Đà Lạt (bản sao)", is_visible: true, limited: true, lines: template.lines })
    expect(draftOf({ mode: "edit", template })).toMatchObject({ name: "Bạn bè Đà Lạt", is_visible: false })
    expect(draftOf({ mode: "copy", template: { ...template, name: "a".repeat(60) } }).name.length).toBeLessThanOrEqual(60)
  })

  it("does not let a shorter word outgrow the one it replaces", () => {
    const changed = withWords(line, "Ở", 100)
    expect(changed).toMatchObject({ text: "Ở", maxHeight: 108 })
    expect(withWords(changed, "Ở nhà", 40).maxHeight).toBe(108)
    expect(withWords(line, "Ở", undefined)).toEqual({ ...line, text: "Ở" })
    expect(withSize(changed, 200)).toMatchObject({ width: 200, maxHeight: 54 })
  })

  it("lists lines from top to bottom and adds one below the lowest, on the shirt", () => {
    expect(readingOrder(template.lines ?? [])).toEqual([1, 0])
    expect(addedLine([line]).y).toBe(430)
    expect(addedLine([{ ...line, y: 790 }]).y).toBe(800)
  })

  it("says what is still missing", () => {
    const draft = draftOf({ mode: "edit", template })
    expect(draftProblem(draft, "text", false)).toBeNull()
    expect(draftProblem({ ...draft, name: " " }, "text", false)).toMatch(/đặt tên/)
    expect(draftProblem({ ...draft, lines: [{ ...line, text: " " }] }, "text", false)).toMatch(/chưa có chữ/)
    expect(draftProblem({ ...draft, product_types: [] }, "text", false)).toMatch(/ít nhất một loại/)
    expect(draftProblem(draft, "picture", false)).toMatch(/chọn ảnh/)
  })

  it("previews on one light and one dark cloth", () => {
    for (const is_dark of [true, false]) {
      const pair = clothPair({ name: "x", hex: "#123456", is_dark, needs_underbase: is_dark })
      expect(pair.map((c) => c.is_dark).sort()).toEqual([false, true])
    }
  })
})

describe("the list", () => {
  it("is searched by name and by words, with or without accents", () => {
    for (const s of ["ban be", "ĐÀ LẠT", "12a", ""]) expect(matches(template, s)).toBe(true)
    expect(matches(template, "hội")).toBe(false)
  })

  it("moves one template a step or to the front", () => {
    expect(movedIds(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"])
    expect(movedIds(["a", "b", "c"], "a", 1)).toEqual(["b", "a", "c"])
    expect(movedIds(["a", "b", "c"], "c", "first")).toEqual(["c", "a", "b"])
    expect(movedIds(["a", "b"], "a", -1)).toEqual(["a", "b"])
  })
})

describe("a chosen picture", () => {
  it("is warned about when it is small or has a background", () => {
    expect(pictureNotes({ width: 3000, height: 3000, clear: true }).every((n) => n.good)).toBe(true)
    const [size, background] = pictureNotes({ width: 500, height: 400, clear: false })
    expect(size.text).toMatch(/8,4 cm.*1100 px/)
    expect(background.text).toMatch(/không có nền trong suốt/)
  })

  it("is sent as it is only when the server takes its type", () => {
    expect(isKnownType(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(true)
    expect(isKnownType(new Uint8Array([0xff, 0xd8, 0xff]))).toBe(true)
    expect(isKnownType(new TextEncoder().encode("RIFF0000WEBP"))).toBe(true)
    expect(isKnownType(new TextEncoder().encode("GIF89a000000"))).toBe(false)
  })
})
