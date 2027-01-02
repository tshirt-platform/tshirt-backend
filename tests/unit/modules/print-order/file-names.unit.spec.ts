import { colorToken, fileToken, itemNumber, printName } from "../../../../src/modules/print-order/file-names"

const job = { side: "front" as const, garment_size: "L", color_name: "Đen", supplier_color_code: "BLK-01" }

const alone = (item_no: number) => ({ item_no, group: null })

describe("fileToken", () => {
  it.each([
    ["Xám đậm", "XAMDAM"],
    ["BLK-01", "BLK01"],
    ["Đỏ", "DO"],
    ["  Xanh dương ", "XANHDUONG"],
    ["../../etc", "ETC"],
    ["", ""],
  ])("%j -> %j", (input, expected) => expect(fileToken(input)).toBe(expected))
})

describe("naming standard", () => {
  it("builds {order}-{item}-{size}-{colour}-{side}", () => {
    expect(printName("1001", alone(1), job)).toBe("1001-1-L-BLK01-front")
    expect(printName("1001", alone(2), { ...job, side: "back", garment_size: "XXL" })).toBe("1001-2-XXL-BLK01-back")
  })

  it("falls back to the colour name, then to a placeholder", () => {
    expect(colorToken({ color_name: "Xám đậm", supplier_color_code: null })).toBe("XAMDAM")
    expect(colorToken({ color_name: null, supplier_color_code: null })).toBe("NOCOLOR")
  })

  it("stays within what the renderer takes, whatever a customer sent", () => {
    const long = "A".repeat(500)
    expect(printName(long, alone(999), { ...job, garment_size: long, supplier_color_code: long }).length).toBeLessThanOrEqual(120)
  })

  it("names a piece of a group by its place and its person", () => {
    const group = { kind: "names" as const, label: null, no: 2, member: null, print_name: "PHƯƠNG THẢO", print_number: "07", group_no: 1, of: 30 }
    expect(printName("1001", { item_no: 4, group }, job)).toBe("1001-N1-02-PHUONGTHAO-L-BLK01-front")
    expect(printName("1001", { item_no: 4, group }, job, true)).toBe("1001-N1-02-BLK01-front")
    const long = "A".repeat(500)
    const longest = printName(long, { item_no: 4, group: { ...group, no: 9999, print_name: long } }, { ...job, garment_size: long, supplier_color_code: long })
    expect(longest.length).toBeLessThanOrEqual(120)
  })

  it("never lets an order number or size escape the file name", () => {
    expect(printName("../../evil", alone(1), { ...job, garment_size: "L/../x" })).toBe("EVIL-1-LX-BLK01-front")
  })
})

describe("itemNumber", () => {
  const at = (id: string, item: string | null, t: string) => ({ id, order_item_id: item, created_at: t })

  it("numbers line items in creation order, sharing a number across sides", () => {
    const jobs = [
      at("pj_3", "item_b", "2026-01-01T00:00:02Z"),
      at("pj_1", "item_a", "2026-01-01T00:00:00Z"),
      at("pj_2", "item_a", "2026-01-01T00:00:01Z"),
    ]
    expect(itemNumber(jobs, jobs[1])).toBe(1)
    expect(itemNumber(jobs, jobs[2])).toBe(1)
    expect(itemNumber(jobs, jobs[0])).toBe(2)
  })

  it("treats legacy jobs without an item id as their own line", () => {
    const jobs = [at("pj_1", null, "2026-01-01T00:00:00Z"), at("pj_2", null, "2026-01-01T00:00:01Z")]
    expect(itemNumber(jobs, jobs[1])).toBe(2)
  })
})
