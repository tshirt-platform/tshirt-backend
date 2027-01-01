import { problemAfter, problemBefore, type CodePromotion } from "../../../../src/lib/discounts/code-problem"

const now = new Date("2026-06-01T00:00:00Z")
const code = (over: Partial<CodePromotion> = {}): CodePromotion => ({
  code: "SALE10", status: "active", is_automatic: false, type: "standard", limit: null, used: 0, rules: [],
  application_method: { target_type: "order", type: "percentage" }, campaign: null, ...over,
})
const before = (p: CodePromotion | null, email: string | null = null) => problemBefore(p, { currency: "vnd", email }, now)

describe("problemBefore", () => {
  it("lets a code in order through", () => expect(before(code())).toBeNull())

  it("gives one answer for every code a customer should not hear about", () => {
    const hidden = [
      null, code({ status: "draft" }), code({ status: "inactive" }), code({ is_automatic: true }), code({ code: "GIAM-TU-5-AO" }),
      code({ campaign: { starts_at: "2026-07-01T00:00:00Z" } }),
      code({ application_method: { type: "fixed", currency_code: "usd" } }),
      code({ campaign: { budget: { type: "use_by_attribute", attribute: "customer_id", limit: 1 } } }),
    ]
    expect(hidden.map((p) => before(p))).toEqual(hidden.map(() => "unknown"))
  })

  it("tells an ended code from a used up one", () => {
    expect(before(code({ campaign: { ends_at: "2026-05-31T00:00:00Z" } }))).toBe("expired")
    expect(before(code({ limit: 5, used: 5 }))).toBe("used_up")
    expect(before(code({ campaign: { budget: { type: "usage", limit: 10, used: 10 } } }))).toBe("used_up")
  })

  it("asks for an email when uses are counted by email", () => {
    const p = code({ campaign: { budget: { type: "use_by_attribute", attribute: "customer_email", limit: 1 } } })
    expect(before(p)).toBe("email")
    expect(before(p, "a@example.com")).toBeNull()
  })
})

describe("problemAfter", () => {
  const tried = { skipped: false, hasShipping: false, beaten: false }
  const method = (over: object) => code({ application_method: { target_type: "items", type: "percentage", ...over } })

  it("names what is missing", () => {
    expect(problemAfter(method({ target_type: "shipping_methods" }), tried)).toBe("shipping")
    expect(problemAfter(method({ target_rules: [{}] }), tried)).toBe("products")
    expect(problemAfter(code({ type: "buyget" }), tried)).toBe("more_products")
    expect(problemAfter(code(), { ...tried, beaten: true })).toBe("better")
    expect(problemAfter(code(), { ...tried, skipped: true })).toBe("used_up")
    expect(problemAfter(code({ rules: [{ attribute: "region_id" }] }), tried)).toBe("not_met")
  })

  it("keeps quiet about a code for certain customers", () => {
    expect(problemAfter(code({ rules: [{ attribute: "customer.groups.id" }] }), tried)).toBe("unknown")
  })
})
