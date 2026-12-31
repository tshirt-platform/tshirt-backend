import { STARTERS } from "../../../../src/lib/design-templates/starters"
import { MAX_LINES, templateLinesSchema } from "../../../../src/lib/design-templates/lines"

const line = { text: "ÁO LỚP", font: "Áp phích", color: "ink", width: 600, y: 300 }
const problem = (lines: unknown) => templateLinesSchema.safeParse(lines).error?.issues[0].message

describe("lines of a template", () => {
  it("accepts every template a shop starts with", () => {
    const lettering = STARTERS.filter((s) => s.kind === "text")
    expect(STARTERS.map((s) => s.id)).toEqual(["team", "name-number", "group", "shout", "t5", "t4", "t1"])
    for (const s of lettering) expect(templateLinesSchema.parse(s.lines)).toEqual(s.lines)
  })

  it("trims the words and keeps every setting", () => {
    const full = { ...line, outline: "paper", block: "#FF5FA8", band: "#141414", curve: -20, spacing: 40, worn: true, x: -50, maxHeight: 120, angle: 7 }
    expect(templateLinesSchema.parse([{ ...full, text: "  ÁO LỚP " }])).toEqual([full])
  })

  it.each([
    ["no words", { text: "   " }, /chưa có chữ/],
    ["too many words", { text: "a".repeat(61) }, /tối đa 60/],
    ["a line break", { text: "a\nb" }, /ký tự lạ/],
    ["a font the store does not have", { font: "Comic Sans" }, /Phông chữ/],
    ["a colour that is no colour", { color: "url(//evil)" }, /Màu chữ/],
    ["a width past the print area", { width: 801 }, /Bề rộng/],
    ["a number that is none", { y: "300" }, /Vị trí dọc/],
    ["endless numbers", { curve: Infinity }, /Độ uốn/],
    ["a field nobody knows", { onclick: "x" }, /trường lạ/],
  ])("refuses %s, in the admin's language", (_name, change, message) => {
    expect(problem([{ ...line, ...change }])).toMatch(message)
  })

  it("needs between one line and the most there may be", () => {
    expect(problem([])).toMatch(/ít nhất một dòng/)
    expect(problem(Array(MAX_LINES).fill(line))).toBeUndefined()
    expect(problem(Array(MAX_LINES + 1).fill(line))).toMatch(/tối đa 8 dòng/)
  })
})
