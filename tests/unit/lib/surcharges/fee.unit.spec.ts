import { feeOf, wrongPrices } from "../../../../src/lib/surcharges/fee"

const FEES = { second_side_fee: 80_000, name_fee: 10_000 }
const two = { designs: [{ side: "front" }, { side: "back" }] }
const group = { id: "g", kind: "names", no: 1, print_name: "AN" }

describe("what a design adds to the price", () => {
  it("is the second side and a name or number", () => {
    expect(feeOf(null, FEES)).toBe(0)
    expect(feeOf({ designs: [{ side: "front" }] }, FEES)).toBe(0)
    expect(feeOf(two, FEES)).toBe(80_000)
    expect(feeOf({ ...two, group }, FEES)).toBe(90_000)
    expect(feeOf({ designs: [{}], group: { ...group, print_name: null, print_number: "07" } }, FEES)).toBe(10_000)
    expect(feeOf({ designs: [{}], group: { ...group, print_name: " " } }, FEES)).toBe(0)
  })
})

describe("prices to put right", () => {
  const base = () => 100_000
  it("leaves lines alone that never had a fee", () => {
    expect(wrongPrices([{ id: "a", unit_price: 5, metadata: null }], base, FEES)).toEqual([])
  })
  it("adds a fee, and takes it off once the design has none", () => {
    expect(wrongPrices([{ id: "a", unit_price: 100_000, metadata: two }], base, FEES)).toEqual([{ id: "a", unit_price: 180_000, is_custom_price: true }])
    expect(wrongPrices([{ id: "a", unit_price: 180_000, is_custom_price: true, metadata: two }], base, FEES)).toEqual([])
    expect(wrongPrices([{ id: "a", unit_price: 180_000, is_custom_price: true, metadata: {} }], base, FEES)).toEqual([{ id: "a", unit_price: 100_000, is_custom_price: false }])
  })
  it("does nothing to a product without a price", () => {
    expect(wrongPrices([{ id: "a", unit_price: 1, metadata: two }], () => null, FEES)).toEqual([])
  })
})
