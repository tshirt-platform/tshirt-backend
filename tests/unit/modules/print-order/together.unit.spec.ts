import { firstOfEach, placeOf, printedTogether, sizesText, type OrderJob } from "../../../../src/modules/print-order/together"

const member = (id: string, no: number) => ({ id, kind: "sizes", no, member: `P${no}` })
const job = (id: string, more: Partial<OrderJob> = {}): OrderJob => ({
  id, order_item_id: `i-${id}`, created_at: `2027-01-01T00:00:0${id}Z`, side: "front", color_hex: "#FFFFFF",
  design_png_url: "a.png", garment_size: "M", quantity: 1, status: "pending", ...more,
})

describe("the place of a piece", () => {
  it("is its item number, or its group and its place there", () => {
    const jobs = [job("1"), job("2", { group: member("b", 1) }), job("3", { group: member("a", 1) }), job("4", { group: member("b", 3) })]
    expect(placeOf(jobs, jobs[0])).toEqual({ item_no: 1, group: null })
    expect(placeOf(jobs, jobs[2]).group).toMatchObject({ group_no: 2, no: 1, of: 1 })
    expect(placeOf(jobs, jobs[1]).group).toMatchObject({ group_no: 1, no: 1, of: 3, member: "P1" })
  })
})

describe("pieces printed from one file", () => {
  const jobs = [
    job("1", { garment_size: "S", quantity: 2 }), job("2", { garment_size: "L" }), job("3", { color_hex: "#000000" }),
    job("4", { side: "back" }), job("5", { design_png_url: "b.png" }), job("6", { status: "cancelled" }), job("7", { placement: { dpi: 300 } }),
  ]
  it("have the same picture, side, cloth and frame, and are still wanted", () => {
    expect(printedTogether(jobs, jobs[1]).map((j) => j.id)).toEqual(["1", "2"])
    expect(printedTogether(jobs, jobs[5]).map((j) => j.id)).toEqual(["6"])
    expect(Object.fromEntries(firstOfEach(jobs))).toEqual({ 1: "1", 2: "1", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7" })
  })
  it("go by the lowest place in their group, whichever was made first", () => {
    const sizes = [job("1", { group: member("g", 2) }), job("2", { group: member("g", 1) })]
    expect(printedTogether(sizes, sizes[0]).map((j) => j.id)).toEqual(["2", "1"])
  })
  it("are counted by size", () => {
    expect(sizesText([jobs[0], jobs[1], job("8", { garment_size: "S" })])).toBe("S ×3, L ×1")
    expect(sizesText([jobs[0]])).toBe("S")
    expect(sizesText([job("9", { garment_size: null }), jobs[0]])).toBe("chưa rõ ×1, S ×2")
  })
})
