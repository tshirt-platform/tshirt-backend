import { describeWarning } from "../../../../src/modules/print-order/print-warnings"

describe("too_many_colors", () => {
  const problem = (value: number | null, maxColors: number | null) =>
    describeWarning("too_many_colors", value, { method: "screen", minLineMm: 0.5, dpi: 300, maxColors }).problem

  it("names the limit only when the design was over it", () => {
    expect(problem(9, 4)).toContain("9 màu, mức tối đa là 4 màu")
    expect(problem(15, 20)).toContain("15 màu, mức tối đa là 12 màu")
    expect(problem(2, 4)).not.toContain("mức tối đa")
    expect(problem(20, null)).toContain("Hình có 20 màu.")
  })
})
