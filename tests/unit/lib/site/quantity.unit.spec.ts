import { afterAdding, quantityRefusal } from "../../../../src/lib/site/quantity"

const red = { variant_id: "v1", metadata: { design_id: "a", sides: [1, 2] } }

describe("the most of one line", () => {
  it("allows the limit itself and refuses one more, with the number for the store's text", () => {
    expect(quantityRefusal([{ quantity: 50 }], 50)).toBeNull()
    expect(quantityRefusal([{ quantity: 51 }], 50)).toMatchObject({ code: "too_many_of_one", values: { most: 50 } })
    expect(quantityRefusal([], 1)).toBeNull()
  })

  it("adds up what Medusa will put into one line", () => {
    const after = afterAdding([{ ...red, quantity: 40 }], [{ variant_id: "v1", metadata: { sides: [1, 2], design_id: "a" }, quantity: 20 }])
    expect(after.map((l) => l.quantity)).toEqual([60])
  })

  it("keeps another design and another variant apart", () => {
    const after = afterAdding([{ ...red, quantity: 40 }], [{ variant_id: "v1", metadata: { design_id: "b" }, quantity: 20 }, { variant_id: "v2" }])
    expect(after.map((l) => l.quantity)).toEqual([40, 20, 1])
  })

  it("does not blame an added item for a large line of another variant", () => {
    expect(afterAdding([{ variant_id: "v9", quantity: 400 }], [{ ...red, quantity: 1 }]).map((l) => l.quantity)).toEqual([1])
  })
})
