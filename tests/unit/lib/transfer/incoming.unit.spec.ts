import { classify } from "../../../../src/lib/transfer/classify"
import { fromApi, fromWebhook, sameTransfer } from "../../../../src/lib/transfer/incoming"

const webhook = {
  id: 92704, gateway: "Vietcombank", transactionDate: "2026-12-31 11:08:33", accountNumber: "1017588888", subAccount: null,
  code: null, content: "DH7K3MX9QWAE chuyen tien", transferType: "in", description: "BankAPINotify", transferAmount: 112000,
  accumulated: 0, referenceCode: "FT26365.0001",
}
const row = {
  id: "0b7a8d1e-7c1f-4f53-9e53-1f5a3ad4f0aa", transaction_date: "2026-12-31 11:08:33", account_number: "1017588888", va: null,
  amount_in: 112000, amount_out: 0, transaction_content: "DH7K3MX9QWAE chuyen tien", reference_number: "FT263650001", code: null,
  bank_brand_name: "Vietcombank",
}

describe("fromWebhook", () => {
  it("reads a transaction, its time in Vietnam", () => {
    expect(fromWebhook(webhook)).toMatchObject({
      source: "webhook", source_id: "92704", direction: "in", amount: 112000, happened_at: new Date("2026-12-31T04:08:33Z"),
    })
  })
  it.each([null, [], {}, "x", { ...webhook, id: undefined }, { ...webhook, transferAmount: -5 }, { ...webhook, transferAmount: "x" }, { ...webhook, transferType: "both" }])(
    "refuses %j", (body) => expect(fromWebhook(body)).toBeNull()
  )
  it("still counts money whose time cannot be read", () => {
    expect(Math.abs(+(fromWebhook({ ...webhook, transactionDate: "?" })?.happened_at ?? 0) - Date.now())).toBeLessThan(5000)
  })
})

describe("the same transfer by webhook and by API", () => {
  const a = fromWebhook(webhook)
  const b = fromApi(row)
  if (!a || !b) throw new Error("both must be readable")

  it("is recognised without a shared id", () => expect(sameTransfer(a, b)).toBe(true))
  it.each([
    ["another amount", { amount: 113000 }], ["another account", { account_number: "1" }], ["another reference", { reference: "FT9" }],
    ["money going out", { direction: "out" as const }], ["the same reference a week later", { happened_at: new Date("2027-01-07T04:08:33Z") }],
  ])("is not mixed up with %s", (_, over) => expect(sameTransfer(a, { ...b, ...over })).toBe(false))
  it("falls back to words and minute when the bank gives no reference", () => {
    expect(sameTransfer({ ...a, reference: "" }, b)).toBe(true)
    expect(sameTransfer({ ...a, reference: "", content: "khac" }, b)).toBe(false)
  })
  it("reads money going out", () => expect(fromApi({ ...row, amount_in: 0, amount_out: 5000 })).toMatchObject({ direction: "out", amount: 5000 }))
})

describe("classify", () => {
  const shop = { number: "1017 588 888", virtual: "VA123" }
  const facts = { direction: "in" as const, account_number: "1017588888" }
  it("only counts money that came into the shop's own account with a known code", () => {
    expect(classify(facts, shop, true)).toBe("matched")
    expect(classify({ ...facts, account_number: "va123" }, shop, true)).toBe("matched")
    expect(classify(facts, shop, false)).toBe("unmatched")
    expect(classify({ ...facts, account_number: "999" }, shop, true)).toBe("wrong_account")
    expect(classify({ ...facts, direction: "out" }, shop, true)).toBe("outgoing")
    expect(classify(facts, { number: "", virtual: "" }, true)).toBe("wrong_account")
  })
})
