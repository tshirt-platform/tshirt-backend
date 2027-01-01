import { planCaptures } from "../../../../src/lib/transfer/captures"
import { paymentRefusal, type CompletedCart } from "../../../../src/lib/transfer/checkout"
import { orderMoney, type MoneyOrder } from "../../../../src/lib/transfer/order-payment"

type Collections = NonNullable<MoneyOrder["payment_collections"]>
const order = (payment_collections: Collections, over: Partial<MoneyOrder> = {}): MoneyOrder =>
  ({ id: "order_1", status: "pending", total: 224000, payment_collections, ...over })
const paid = (id: string, amount: number, captured: number[] = [], canceled_at: string | null = null) => ({
  id, amount, canceled_at, provider_id: "pp_sepay_full", captures: captured.map((n, i) => ({ id: `${id}_c${i}`, amount: n })), refunds: [],
})
const money = (o: MoneyOrder) => {
  const m = orderMoney(o)
  if (!m) throw new Error("paid by transfer")
  return m
}

describe("orderMoney", () => {
  it("rounds a total with a fraction once, to whole dong", () => {
    expect(money(order([{ id: "pc", payments: [paid("p", 158363.5)] }], { total: 158363.5 })).total).toBe(158364)
  })

  it("leaves a cancelled payment alone and finds the collection an edit opened", () => {
    const m = money(order([
      { id: "old", status: "canceled", amount: 224000, payments: [paid("p1", 224000, [], "2026-12-31")] },
      { id: "new", status: "not_paid", amount: 423000, payments: [] },
    ], { total: 423000 }))
    expect(m).toMatchObject({ plan: "full", total: 423000, payments: [], open: [{ id: "new", amount: 423000 }] })
  })

  it("adds up the captures of both payments of an order made dearer after it was paid", () => {
    const m = money(order([
      { id: "a", status: "completed", amount: 224000, payments: [paid("p1", 224000, [224000])] },
      { id: "b", status: "authorized", amount: 199000, payments: [paid("p2", 199000, [50000])] },
    ], { total: 423000 }))
    expect(m).toMatchObject({ captured: 274000, payments: [{ id: "p2", room: 149000 }], open: [] })
  })

  it("counts as cancelled when all prints were cancelled", () => {
    const o = order([{ id: "pc", payments: [paid("p", 224000)] }])
    expect([orderMoney(o)?.canceled, orderMoney(o, true)?.canceled]).toEqual([false, true])
  })

  it("keeps the percentage agreed at checkout, for a deposit and within what a shop can set", () => {
    const deposit = [{ id: "pc", payments: [{ ...paid("p", 224000), provider_id: "pp_sepay_deposit" }] }]
    const percents = [30, 5, 95, "30", 33.5].map((deposit_percent) => money(order(deposit, { metadata: { deposit_percent } })).percent)
    expect(percents).toEqual([30, null, null, null, null])
    expect(money(order([{ id: "pc", payments: [paid("p", 1)] }], { metadata: { deposit_percent: 30 } })).percent).toBeNull()
  })
})

describe("planCaptures", () => {
  const plan = (o: MoneyOrder, received: number) => planCaptures(money(o), received)
  const one = (total: number, amount = total, captured: number[] = []) => order([{ id: "pc", status: "authorized", amount, payments: [paid("p", amount, captured)] }], { total })

  it("captures what came in, less what is captured already", () => {
    expect(plan(one(224000), 112000)).toEqual({ payments: [{ id: "p", amount: 112000 }], open: [], left: 0 })
    expect(plan(one(224000, 224000, [112000]), 224000).payments).toEqual([{ id: "p", amount: 112000 }])
    expect(plan(one(224000, 224000, [224000]), 224000).payments).toEqual([])
  })
  it("never captures more than the order costs, also after it was made cheaper", () => {
    expect(plan(one(224000, 423000), 423000)).toEqual({ payments: [{ id: "p", amount: 224000 }], open: [], left: 0 })
    expect(plan(one(224000), 250000).payments).toEqual([{ id: "p", amount: 224000 }])
  })
  it("takes the whole amount when only a fraction of a dong is in the way", () => {
    expect(plan(one(158363.5), 158364)).toEqual({ payments: [{ id: "p", amount: 158363.5 }], open: [], left: 0 })
    expect(plan(one(158363.4), 158363)).toEqual({ payments: [{ id: "p", amount: 158363.4 }], open: [], left: 0 })
  })
  it("goes on to the collection an edit opened, and says what found no place", () => {
    const edited = order([
      { id: "a", status: "completed", amount: 224000, payments: [paid("p1", 224000, [224000])] },
      { id: "b", status: "not_paid", amount: 199000, payments: [] },
    ], { total: 423000 })
    expect(plan(edited, 423000)).toEqual({ payments: [], open: [{ id: "b", amount: 199000 }], left: 0 })
    const closed = order([{ id: "a", status: "canceled", payments: [paid("p1", 224000, [], "2026-12-31")] }])
    expect(plan(closed, 224000)).toEqual({ payments: [], open: [], left: 224000 })
  })
})

describe("paymentRefusal", () => {
  const cart = (provider_id: string, over: Partial<CompletedCart> = {}): CompletedCart =>
    ({ currency_code: "vnd", payment_collection: { payment_sessions: [{ provider_id }] }, ...over })
  const all = ["cod", "deposit", "full"] as const
  const check = (c: CompletedCart, offered: readonly (typeof all)[number][] = all) => paymentRefusal(c, [...offered], 50)

  it("lets through what is offered", () => {
    for (const p of ["pp_system_default", "pp_sepay_full", "pp_sepay_deposit"]) expect(check(cart(p))).toBeNull()
    expect(check(cart("pp_sepay_deposit", { metadata: { deposit_percent: 50 } }))).toBeNull()
    expect(check(cart("pp_system_default", { currency_code: "usd" }))).toBeNull()
  })
  it("refuses a way that is off, another currency, and a deposit that is not the one shown", () => {
    expect(check(cart("pp_sepay_full"), ["cod"])?.code).toBe("pay_method_off")
    expect(check(cart("pp_sepay_full", { currency_code: "usd" }))?.code).toBe("transfer_vnd_only")
    expect(check(cart("pp_sepay_deposit", { metadata: { deposit_percent: 30 } }))).toMatchObject({ code: "deposit_changed", message: expect.stringContaining("50%"), values: { percent: 50 } })
    expect(check(cart("pp_sepay_full", { metadata: { deposit_percent: 30 } }))).toBeNull()
  })
  it("does not stand in the way of asking for an order again", () => {
    expect(check(cart("pp_sepay_full", { completed_at: "2026-12-31" }), [])).toBeNull()
  })
})
