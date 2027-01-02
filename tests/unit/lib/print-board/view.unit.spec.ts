import { DEFAULT_PRINT_CONFIG_META } from "@tshirt-platform/shared"
import { matchesSearch } from "../../../../src/lib/print-board/search"
import { toBoardOrder, type JobDetail, type OrderRow } from "../../../../src/lib/print-board/view"

const order: OrderRow = {
  id: "order_1",
  display_id: 12,
  created_at: "2026-12-01T00:00:00.000Z",
  status: "pending",
  email: "ngoc@example.com",
  currency_code: "vnd",
  total: 523000,
  items: [
    { id: "li_1", title: "Tee", detail: { quantity: 2 }, metadata: { garment: { size: "M", color_name: "Trắng" } } },
    { id: "li_2", title: "Hoodie", quantity: 1 },
  ],
  shipping_address: {
    first_name: "Đặng Thị Ngọc", last_name: "", phone: "0987 654 321",
    address_1: "45 Lê Lợi", address_2: "Phường Hải Châu", city: "Đà Nẵng", province: "Đà Nẵng",
  },
  payment_collections: [{ captured_amount: 0, payments: [{ provider_id: "pp_system_default" }] }],
}
const jobs: JobDetail[] = [
  { id: "pj_1", order_id: "order_1", order_item_id: "li_1", side: "front", status: "shipped", garment_size: "L", tracking_number: "GHN-1" },
  { id: "pj_2", order_id: "order_1", order_item_id: "li_1", side: "back", status: "processing" },
]

describe("toBoardOrder", () => {
  it("tells how each print was ordered: by the order, then the product, then DTF", () => {
    const placement = {
      side: "front", print_size_mm: { width: 90, height: 90 }, artwork_px: { width: 1063, height: 1063 }, dpi: 300,
      reference: "HPS", top_offset_mm: 140, horizontal_offset_mm: 0, method: "vinyl",
    }
    const print = {
      method: "screen", dpi: 300, min_image_dpi: 150, min_line_mm: 0.5, max_colors: 4,
      frames: { front: { width_mm: 300, height_mm: 400, top_mm: 40, offset_x_mm: 0 } },
    }
    const items = [{ ...order.items![0], product: { metadata: { print_config: { ...DEFAULT_PRINT_CONFIG_META, print } } } }]
    const [front, back] = jobs
    const view = toBoardOrder({ ...order, items }, [{ ...front, placement }, back, { ...front, id: "pj_3", order_item_id: null }])
    expect(view.jobs.map((j) => j.method)).toEqual(["vinyl", "screen", "dtf"])
  })

  it("keeps what the shop owner needs", () => {
    const view = toBoardOrder(order, jobs)
    expect(view).toMatchObject({ status: "processing", order_canceled: false, total: 523000, cod_total: 523000 })
    expect(view.customer).toEqual({
      name: "Đặng Thị Ngọc", phone: "0987 654 321",
      address: "45 Lê Lợi, Phường Hải Châu, Đà Nẵng", email: "ngoc@example.com",
    })
    expect(view.items).toEqual([
      { id: "li_1", title: "Tee", quantity: 2, size: "L", color: "Trắng", group: null },
      { id: "li_2", title: "Hoodie", quantity: 1, size: null, color: null, group: null },
    ])
    expect(view.jobs.map((j) => [j.side, j.status, j.tracking_number])).toEqual([
      ["front", "shipped", "GHN-1"], ["back", "processing", null],
    ])
  })

  it("asks for no cash when the order is captured or paid another way", () => {
    const paid = { ...order, payment_collections: [{ captured_amount: 523000, payments: [{ provider_id: "pp_system_default" }] }] }
    const online = { ...order, payment_collections: [{ captured_amount: 0, payments: [{ provider_id: "pp_stripe_stripe" }] }] }
    expect(toBoardOrder(paid, jobs).cod_total).toBeNull()
    expect(toBoardOrder(online, jobs).cod_total).toBeNull()
  })

  it("asks for no cash for a cancelled order, and for it again after a refund", () => {
    expect(toBoardOrder({ ...order, status: "canceled" }, jobs).cod_total).toBeNull()
    const refunded = { ...order, total: 300000, payment_collections: [{ captured_amount: 200000, refunded_amount: 200000 }] }
    expect(toBoardOrder(refunded, jobs).cod_total).toBe(300000)
  })

  it("copes with an order that has no address, items or payment", () => {
    const bare = toBoardOrder({ id: "o", display_id: 1, created_at: order.created_at, currency_code: "vnd", status: "canceled" }, [])
    expect(bare).toMatchObject({ order_canceled: true, items: [], jobs: [], cod_total: null, customer: { name: "", address: "" } })
  })
})

describe("matchesSearch", () => {
  it.each(["12", "#12", "dang thi ngoc", "NGỌC", "ngoc@", "0987654", "0987.654", "ghn1"])("finds the order by %s", (q) => {
    expect(matchesSearch(q, order, jobs)).toBe(true)
  })

  it.each(["1", "#1", "#0987", "21", "tuấn", "-"])("does not find it by %s", (q) => {
    expect(matchesSearch(q, order, jobs)).toBe(false)
  })
})
