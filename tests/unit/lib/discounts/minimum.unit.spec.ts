import { belowMinimum, countGoods, GOODS, minimumOf } from "../../../../src/lib/discounts/minimum"

const rules = [{ attribute: "total_pieces", values: [{ value: "5" }] }, { attribute: GOODS, values: [{ value: "300000" }] }]

describe("the smallest order of a code", () => {
  it("is read from its own rule only", () => {
    expect(minimumOf(rules)).toBe(300000)
    expect(minimumOf(rules.slice(0, 1))).toBe(0)
    expect(minimumOf(null)).toBe(0)
  })

  it("says what is missing, up to the very amount", () => {
    expect(belowMinimum(rules, [{ subtotal: 199000 }])).toEqual({ from: 300000, missing: 101000 })
    expect(belowMinimum(rules, [{ subtotal: 199000 }, { subtotal: "101000" }])).toBeNull()
    expect(belowMinimum([], [])).toBeNull()
  })

  it("counts nothing for lines that make no sense", () => {
    expect(countGoods(null)).toEqual({ [GOODS]: 0 })
    expect(countGoods([{ subtotal: "x" }])).toEqual({ [GOODS]: 0 })
  })
})
