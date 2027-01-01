import { codeRow, termOf, tiersAt, type PromotionRow } from "../../../../src/lib/discounts/terms"

const day = (n: number) => new Date(Date.UTC(2027, 0, n))
const row = (id: string, from: number, until: number | null, over: Partial<PromotionRow> = {}): PromotionRow => ({
  id, code: "SALE10", type: "standard", is_automatic: false, status: "active", created_at: day(from), deleted_at: until ? day(until) : null,
  rules: [], application_method: { type: "percentage", target_type: "order", allocation: "across", value: "10" }, ...over,
})

describe("the discounts an order was placed with", () => {
  it("takes the tiers that held on that day, switched off ones left out", () => {
    const rows = [row("old", 1, 5), row("new", 5, null), row("off", 1, 5, { status: "inactive" })]
    expect(tiersAt(rows, day(3), []).map((r) => r.id)).toEqual(["old"])
    expect(tiersAt(rows, day(8), []).map((r) => r.id)).toEqual(["new"])
  })

  it("gives no tier to an order older than any of them, unless it carries one", () => {
    const rows = [row("gone", 2, 3), row("now", 4, null)]
    expect(tiersAt(rows, day(1), [])).toEqual([])
    expect(tiersAt(rows, day(1), ["SALE10"]).map((r) => r.id)).toEqual(["now"])
  })

  it("prefers the promotion the order points at, then the one of its day, then the latest", () => {
    const rows = [row("first", 1, 3), row("second", 3, 6), row("third", 6, null)]
    expect(codeRow(rows, "SALE10", new Set(["first"]), day(4))?.id).toBe("first")
    expect(codeRow(rows, "SALE10", new Set(), day(4))?.id).toBe("second")
    expect(codeRow([row("late", 9, null)], "SALE10", new Set(), day(4))?.id).toBe("late")
    expect(codeRow(rows, "NO", new Set(), day(4))).toBeNull()
  })

  it("keeps the rules about what is in the order, and no limit, last day or customer", () => {
    const rules = [{ attribute: "customer.groups.id", operator: "in", values: [{ value: "vip" }] }, { attribute: "total_pieces", operator: "gte", values: [{ value: "5" }] }]
    const term = termOf({ ...row("a", 1, null), rules, limit: 1, used: 1, campaign: { ends_at: day(1) } } as PromotionRow)
    expect(term?.rules).toEqual([{ attribute: "total_pieces", operator: "gte", values: [{ value: "5" }] }])
    expect(term?.application_method.value).toBe(10)
    expect(Object.keys(term ?? {}).sort()).toEqual(["application_method", "code", "id", "is_automatic", "rules", "type"])
  })
})
