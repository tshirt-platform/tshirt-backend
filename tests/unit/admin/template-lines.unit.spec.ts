import { addedLine, finished, guessedHeight, looksDifferent, measured, readingOrder, sized, toMeasure, withWords, type DraftLine, type Sizing } from "../../../src/admin/lib/template-lines"
import { STARTERS } from "../../../src/lib/design-templates/starters"
import { templateLineSchema, type TemplateLine } from "../../../src/lib/design-templates/lines"

const line: TemplateLine = { text: "CŨ", font: "Áp phích", color: "ink", width: 400, y: 300 }

describe("other words in a line", () => {
  it("do not outgrow the ones they replace", () => {
    const changed = withWords(line, "Ở", 100)
    expect(changed).toEqual({ ...line, text: "Ở", maxHeight: 108 })
    expect(withWords(changed, "Ở nhà", 40).maxHeight).toBe(108)
  })

  it("are held to a guess until the old ones are measured, whatever is typed meanwhile", () => {
    const original = { ...line, text: "CHI NHÁNH QUẬN 3" }
    let draft: DraftLine = original
    for (const text of ["", "Ở", "Ở n", "Ở nhà"]) draft = withWords(draft, text, undefined)
    expect(draft.maxHeight).toBe(Math.round(guessedHeight(original) * 1.08))
    expect(draft.maxHeight).toBeLessThan(80)
    expect(toMeasure(draft)).toEqual(original)
    expect(measured(draft, undefined)).toBe(draft)
    expect(measured(draft, 60)).toEqual({ ...original, text: "Ở nhà", maxHeight: 65 })
  })

  it("keep the size chosen before the old ones were measured", () => {
    const small = sized(withWords(line, "Ở", undefined), 200, null).made
    expect(measured(small, 100)).toMatchObject({ width: 200, maxHeight: 54 })
  })

  it("are saved without what only the editor needs", () => {
    const saved = finished(withWords(line, " Ở ", undefined))
    expect(saved.text).toBe("Ở")
    expect(templateLineSchema.safeParse(saved).success).toBe(true)
    expect(toMeasure(saved)).toBe(saved)
  })
})

describe("the size slider", () => {
  const slide = (start: DraftLine, widths: number[]) =>
    widths.reduce<{ made: DraftLine; last: Sizing | null }>(({ made, last }, w) => {
      const next = sized(made, w, last)
      return { made: next.made, last: next }
    }, { made: start, last: null }).made
  const start = { ...line, maxHeight: 93 }

  it("comes back to where it was, down to the smallest and up again", () => {
    const down = Array.from({ length: 69 }, (_, i) => 400 - i * 5)
    expect(slide(start, [...down, ...down.reverse()])).toEqual(start)
  })

  it("starts anew once something else has changed", () => {
    const first = sized(start, 200, null)
    const moved = { ...first.made, y: 500 }
    expect(sized(moved, 400, first).made).toMatchObject({ y: 500, width: 400, maxHeight: 94 })
  })
})

describe("the lines of a template", () => {
  it("are listed from top to bottom, and a new one goes below the lowest, on the shirt", () => {
    expect(readingOrder([line, { ...line, y: 100 }])).toEqual([1, 0])
    expect(addedLine([line]).y).toBe(430)
    expect(addedLine([withWords({ ...line, y: 790 }, "Ở", undefined)])).toMatchObject({ y: 800, maxHeight: 90 })
    expect(addedLine([withWords(line, "Ở", undefined)])).not.toHaveProperty("original")
  })

  it("need a new small picture only when it would look different", () => {
    const was = { lines: STARTERS[0].lines as unknown as TemplateLine[], cloth: "Đỏ" }
    expect(looksDifferent({ ...was, lines: [...was.lines] }, was)).toBe(false)
    expect(looksDifferent({ ...was, cloth: "Đen" }, was)).toBe(true)
    expect(looksDifferent({ ...was, lines: [withWords(was.lines[0], "12B", 100), ...was.lines.slice(1)] }, was)).toBe(true)
  })
})
