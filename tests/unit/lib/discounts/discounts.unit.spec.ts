import { refuseTiers } from "../../../../src/api/admin/quantity-discounts/validators"
import { sameDiscounts } from "../../../../src/lib/discounts/cart"
import { discountsOf } from "../../../../src/lib/discounts/order"
import { wholeAmounts } from "../../../../src/lib/discounts/whole-amounts"

const add = (item_id: string, code: string, amount: number) => ({ action: "addItemAdjustment", item_id, code, amount })

describe("wholeAmounts", () => {
  it("keeps the sum of a code and never leaves a fraction", () => {
    const actions = [add("a", "X", 33.4), add("b", "X", 33.3), add("c", "X", 33.3)]
    const whole = wholeAmounts(actions, { items: [{ id: "a", subtotal: 100 }, { id: "b", subtotal: 100 }, { id: "c", subtotal: 100 }] })
    expect([...whole.values()]).toEqual([34, 33, 33])
  })

  it("stays within the price of a line over several codes", () => {
    const actions = [add("a", "X", 1.5), add("a", "Y", 1.5)]
    const whole = wholeAmounts(actions, { items: [{ id: "a", subtotal: 3 }] })
    expect([...whole.values()].reduce((n, v) => n + v, 0)).toBe(3)
  })
})

describe("sameDiscounts", () => {
  const cart = (amount: number, code = "X") => ({ id: "c", currency_code: "vnd", items: [{ id: "a", adjustments: [{ code, amount }] }] })
  it("notices another amount, another code and a missing one", () => {
    expect(sameDiscounts(cart(100), [add("a", "X", 100)])).toBe(true)
    expect(sameDiscounts(cart(100), [add("a", "X", 90)])).toBe(false)
    expect(sameDiscounts(cart(100), [add("a", "Y", 100)])).toBe(false)
    expect(sameDiscounts(cart(100), [])).toBe(false)
    expect(sameDiscounts({ id: "c", currency_code: "vnd", items: [{ id: "a" }] }, [add("a", "X", 100)])).toBe(false)
  })
})

describe("discountsOf", () => {
  it("adds up each code over lines and delivery", () => {
    const order = {
      items: [{ adjustments: [{ code: "GIAM-TU-5-AO", amount: 100 }, { code: "X", amount: 5 }] }, { adjustments: [{ code: "GIAM-TU-5-AO", amount: 50 }] }],
      shipping_methods: [{ adjustments: [{ code: "SHIP", amount: 25000 }] }],
    }
    expect(discountsOf(order)).toEqual([
      { code: "GIAM-TU-5-AO", tier_from: 5, amount: 150 }, { code: "X", tier_from: null, amount: 5 }, { code: "SHIP", tier_from: null, amount: 25000 },
    ])
  })
})

describe("refuseTiers", () => {
  const ask = (tiers: { from: number; percent: number }[], enabled = true) => refuseTiers({ enabled, combine: true, tiers })
  it("wants more off for more pieces", () => {
    expect(ask([{ from: 10, percent: 10 }, { from: 5, percent: 5 }])).toBeNull()
    expect(ask([{ from: 5, percent: 5 }, { from: 5, percent: 10 }])).toMatch(/cùng bắt đầu từ 5/)
    expect(ask([{ from: 5, percent: 10 }, { from: 10, percent: 5 }])).toMatch(/không nhiều hơn/)
    expect(ask([])).toMatch(/ít nhất một mức/)
    expect(ask([], false)).toBeNull()
  })
})
