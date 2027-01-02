import { depositRefusal, designRefusal, groupRefusal, type GroupLine } from "../../../../src/lib/group-orders/rules"

const line = (no: number, more: object = {}, quantity = 1): GroupLine => ({
  id: `l${no}`, quantity,
  metadata: { designs: [{ side: "front", png_url: "p", json_url: "j" }], group: { id: "g", kind: "pictures", no, ...more } },
})

describe("a group that may be ordered", () => {
  it("has a design for everyone, each in a place of their own", () => {
    expect(groupRefusal([line(1), line(2), { id: "other", quantity: 9, metadata: null }], 50)).toBeNull()
    expect(groupRefusal([line(1), line(1)], 50)?.code).toBe("group_broken")
    expect(groupRefusal([line(1), line(2, { kind: "names" })], 50)?.code).toBe("group_broken")
    expect(groupRefusal([line(1, { no: 0 })], 50)?.code).toBe("group_broken")
    expect(groupRefusal([{ id: "x", metadata: { group: { id: "g", kind: "names", no: 1 } } }], 50)?.code).toBe("group_broken")
  })

  it("has something to print for every name, and one picture for a side", () => {
    expect(groupRefusal([line(1, { kind: "names" })], 50)?.code).toBe("group_broken")
    expect(groupRefusal([line(1, { kind: "names", print_number: "07" })], 50)).toBeNull()
    const twice = line(1)
    const design = (twice.metadata?.designs as object[])[0]
    expect(groupRefusal([{ ...twice, metadata: { ...twice.metadata, designs: [design, design] } }], 50)?.code).toBe("group_broken")
  })

  it("is not larger than the shop allows, unless it is one design in many sizes", () => {
    expect(groupRefusal([line(1, {}, 2), line(2)], 2)).toMatchObject({ code: "group_too_large", values: { most: 2 } })
    expect(groupRefusal([line(1, { kind: "sizes" }, 60)], 50)).toBeNull()
  })
})

describe("a line without a design", () => {
  it("is refused by name, in a group or not", () => {
    expect(designRefusal([line(1), { id: "x", product_title: "Polo", metadata: {} }])).toMatchObject({ code: "design_missing", values: { title: "Polo" } })
    expect(designRefusal([{ id: "x", metadata: null }])?.code).toBe("design_missing")
  })
  it("is not seen in one saved before designs had sides", () => {
    expect(designRefusal([line(1), { id: "old", metadata: { design_png_url: "p", design_json_url: "j" } }])).toBeNull()
  })
})

describe("paying ahead for a group", () => {
  const five = [line(1, {}, 3), line(2, {}, 2)]
  it("is asked from a number of pieces on", () => {
    expect(depositRefusal(five, 5, "cod", ["cod", "deposit"])).toMatchObject({ code: "group_needs_deposit", values: { from: 5 } })
    expect(depositRefusal(five, 6, "cod", ["cod", "deposit"])).toBeNull()
    expect(depositRefusal(five, 5, null, ["cod", "deposit"])).toBeNull()
  })
  it("is not asked when the shop switched it off or has no other way to pay", () => {
    expect(depositRefusal(five, 0, "cod", ["cod", "full"])).toBeNull()
    expect(depositRefusal(five, 5, "cod", ["cod"])).toBeNull()
  })
  it("counts each group by itself", () => {
    expect(depositRefusal([line(1, {}, 3), line(1, { id: "h" }, 3)], 5, "cod", ["cod", "full"])).toBeNull()
  })
})
