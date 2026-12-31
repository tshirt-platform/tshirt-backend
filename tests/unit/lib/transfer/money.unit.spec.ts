import { moneyOf, receivedOf, type MoneyInput } from "../../../../src/lib/transfer/money"
import { depositOf, dueOf, methodOfProvider } from "../../../../src/lib/transfer/plans"

const order = (over: Partial<MoneyInput>): MoneyInput => ({
  due: 112000, released: false, received: 0, returned: 0, total: 224000, captured: 0, refunded: 0, canceled: false, ...over,
})

describe("depositOf", () => {
  it.each([
    [224000, 50, 112000], [199000, 50, 100000], [225000, 50, 113000], [333000, 30, 100000], [1000, 10, 1000], [500, 50, 500], [0, 50, 0],
  ])("of %d at %d%% is %d", (total, percent, expected) => {
    expect(depositOf(total, percent)).toBe(expected)
  })
  it("asks for everything when the plan is to pay in full, to the last dong", () => {
    expect(dueOf("full", 224500, 50)).toBe(224500)
  })
})

describe("moneyOf", () => {
  it.each<[string, Partial<MoneyInput>, ReturnType<typeof moneyOf>]>([
    ["nothing sent yet", {}, { waiting: true, missing: 112000, on_delivery: 112000, to_return: 0 }],
    ["part of the deposit", { received: 50000 }, { waiting: true, missing: 62000, on_delivery: 112000, to_return: 0 }],
    ["the deposit", { received: 112000, released: true }, { waiting: false, missing: 0, on_delivery: 112000, to_return: 0 }],
    ["a bit more than the deposit", { received: 120000, released: true }, { waiting: false, missing: 0, on_delivery: 104000, to_return: 0 }],
    ["the deposit twice", { received: 224000, released: true, captured: 224000 }, { waiting: false, missing: 0, on_delivery: 0, to_return: 0 }],
    ["more than the order", { received: 250000, released: true, captured: 224000 }, { waiting: false, missing: 0, on_delivery: 0, to_return: 26000 }],
    ["more than the order, given back", { received: 250000, returned: 26000, released: true, captured: 224000 }, { waiting: false, missing: 0, on_delivery: 0, to_return: 0 }],
    ["cancelled before paying", { canceled: true }, { waiting: false, missing: 0, on_delivery: 0, to_return: 0 }],
    ["cancelled after paying", { canceled: true, received: 112000, released: true, captured: 112000, refunded: 112000 }, { waiting: false, missing: 0, on_delivery: 0, to_return: 112000 }],
    ["paid after it was cancelled", { canceled: true, received: 112000 }, { waiting: false, missing: 0, on_delivery: 0, to_return: 112000 }],
    ["made cheaper after it was paid", { total: 224000, received: 423000, captured: 423000, released: true }, { waiting: false, missing: 0, on_delivery: 0, to_return: 199000 }],
    ["made cheaper, and refunded in Medusa", { received: 423000, captured: 423000, refunded: 199000, released: true }, { waiting: false, missing: 0, on_delivery: 0, to_return: 199000 }],
    ["that refund sent back by hand", { received: 423000, captured: 423000, refunded: 199000, returned: 199000, released: true }, { waiting: false, missing: 0, on_delivery: 0, to_return: 0 }],
    ["made dearer after the excess went back", { total: 300000, received: 250000, returned: 26000, captured: 224000, released: true }, { waiting: false, missing: 0, on_delivery: 76000, to_return: 0 }],
  ])("%s", (_, input, expected) => {
    expect(moneyOf(order(input))).toEqual(expected)
  })
})

describe("receivedOf", () => {
  it("takes the larger of the bank and the admin, never both: it may be the same money", () => {
    expect(receivedOf(112000, 112000)).toBe(112000)
    expect(receivedOf(0, 112000)).toBe(112000)
    expect(receivedOf(224000, 112000)).toBe(224000)
    expect(receivedOf(50000, null, 60000)).toBe(60000)
  })
})

it("reads the way to pay from the provider alone", () => {
  expect(["pp_system_default", "pp_sepay_deposit", "pp_sepay_full", "pp_stripe", null].map(methodOfProvider))
    .toEqual(["cod", "deposit", "full", null, null])
})
