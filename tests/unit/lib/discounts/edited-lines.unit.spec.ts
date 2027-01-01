import { keptLines, lineAdjustments, piecesOf, sameAdjustments, type EditedLine } from "../../../../src/lib/discounts/edited-lines"

const line = (over: Partial<EditedLine> = {}): EditedLine => ({
  id: "a", quantity: 3, subtotal: 597_000, original_total: 597_000, detail: {}, adjustments: [], ...over,
})
const off = (amount: number, code = "BOT50K", item_id = "a") => ({ action: "addItemAdjustment", code, item_id, amount })
const ids = (code: string) => `promo_${code}`

describe("the lines of a changed order", () => {
  it("tells ordered, counted and kept pieces apart", () => {
    const detail = { return_requested_quantity: 1, return_received_quantity: 2, return_dismissed_quantity: 1 }
    expect(piecesOf(line({ quantity: 10, detail }))).toEqual({ ordered: 10, counted: 7, kept: 6 })
  })

  it("works discounts out on what stays only", () => {
    const some = line({ detail: { return_requested_quantity: 1 }, adjustments: [{ code: "X", amount: 5 }] })
    const none = line({ id: "b", detail: { return_requested_quantity: 3 } })
    expect(keptLines([some, none])).toEqual([expect.objectContaining({ id: "a", quantity: 2, subtotal: 398_000, adjustments: undefined })])
  })

  it("writes the amount as it is on a line without returns", () => {
    expect(lineAdjustments([line()], [], [off(50_000)], ids).get("a")).toEqual([
      { code: "BOT50K", amount: 50_000, promotion_id: "promo_BOT50K", is_tax_inclusive: false },
    ])
  })

  it("states it per piece in whole dong when pieces come back, never above the price", () => {
    const back = line({ detail: { return_requested_quantity: 1 } })
    expect(lineAdjustments([back], [], [off(33_333)], ids).get("a")?.[0].amount).toBe(16_667 * 3)
    const all = lineAdjustments([back], [], [off(300_001, "A"), off(97_999, "B")], ids).get("a") ?? []
    expect(all.reduce((n, a) => n + Number(a.amount), 0)).toBe(597_000)
  })

  it("leaves a line that goes back completely the discount it was sold with", () => {
    const back = line({ detail: { return_requested_quantity: 3 } })
    const before = [line({ adjustments: [{ code: "X", amount: "90", promotion_id: "p" }] })]
    expect(lineAdjustments([back], before, [], ids).get("a")).toEqual([{ code: "X", amount: 90, promotion_id: "p", is_tax_inclusive: false }])
    expect(lineAdjustments([line({ quantity: 0 })], before, [], ids).get("a")).toEqual([])
  })

  it("sees when nothing has to be written", () => {
    const held = line({ adjustments: [{ code: "X", amount: "90" }, { code: "Y", amount: 0 }] })
    expect(sameAdjustments([held], new Map([["a", [{ code: "X", amount: 90 }]]]))).toBe(true)
    expect(sameAdjustments([held], new Map([["a", [{ code: "X", amount: 91 }]]]))).toBe(false)
    expect(sameAdjustments([held], new Map())).toBe(false)
  })
})
