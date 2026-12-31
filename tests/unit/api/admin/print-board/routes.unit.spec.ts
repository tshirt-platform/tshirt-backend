import { GET as list } from "../../../../../src/api/admin/print-board/route"
import { GET as detail, POST } from "../../../../../src/api/admin/print-board/[orderId]/route"
import { POST as POST_JOB } from "../../../../../src/api/admin/print-orders/[id]/route"
import { PUT } from "../../../../../src/api/admin/print-board/[orderId]/tracking/route"

type Job = { id: string; order_id: string; status: string }

const query = { graph: jest.fn() }
const store = {
  listPrintJobs: jest.fn(), updatePrintJobs: jest.fn(), listTransferPayments: jest.fn(), bankTotals: jest.fn(),
  retrievePrintJob: jest.fn(async (id: string) => jobs.find((j) => j.id === id)),
}
let jobs: Job[]

const makeRes = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() })
const makeReq = (extra: object) => ({
  query: {}, params: {}, body: {}, ...extra,
  scope: { resolve: (key: string) => (key === "query" ? query : store) },
})
async function run(handler: typeof list, req: object) {
  const res = makeRes()
  await handler(makeReq(req) as never, res as never)
  return { code: res.status.mock.calls[0]?.[0] ?? 200, body: res.json.mock.calls[0][0] }
}

beforeEach(() => {
  store.listTransferPayments.mockReset().mockResolvedValue([])
  store.bankTotals.mockReset().mockResolvedValue(new Map())
  jobs = [
    { id: "pj_1", order_id: "order_01A", status: "pending" },
    { id: "pj_2", order_id: "order_01A", status: "pending" },
    { id: "pj_3", order_id: "order_01B", status: "processing" },
    { id: "pj_4", order_id: "order_01C", status: "pending" },
  ]
  store.listPrintJobs.mockReset().mockImplementation(
    async (f: { order_id?: string | string[] }, c: { skip?: number; take: number }) =>
      jobs.filter((j) => !f.order_id || [f.order_id].flat().includes(j.order_id)).slice(c.skip ?? 0, (c.skip ?? 0) + c.take)
  )
  store.updatePrintJobs.mockReset().mockImplementation(async ({ selector, data }: { selector: { id: string[]; status?: string[] }; data: object }) => {
    for (const j of jobs) if (selector.id.includes(j.id) && (selector.status ?? [j.status]).includes(j.status)) Object.assign(j, data)
  })
  query.graph.mockReset().mockImplementation(async ({ filters }: { filters: { id: string[] } }) => ({
    data: ["order_01A", "order_01B", "order_01C"].filter((id) => filters.id.includes(id)).map((id, i) => ({
      id, display_id: i + 1, created_at: "2026-12-01", currency_code: "vnd", email: `${id}@example.com`,
    })),
  }))
})

describe("GET /admin/print-board", () => {
  it("lists orders newest first with counts", async () => {
    const { body } = await run(list, {})
    expect(body.orders.map((o: { id: string }) => o.id)).toEqual(["order_01C", "order_01B", "order_01A"])
    expect(body.orders[2].jobs).toHaveLength(2)
    expect(body).toMatchObject({ count: 3, offset: 0, limit: 20, counts: { all: 3, pending: 2, processing: 1 } })
  })

  it("filters by status and pages, while the counts still cover every tab", async () => {
    const { body } = await run(list, { query: { status: "pending", limit: "1", offset: "1" } })
    expect(body.orders.map((o: { id: string }) => o.id)).toEqual(["order_01A"])
    expect(body).toMatchObject({ count: 2, counts: { all: 3, processing: 1 } })
  })

  it("narrows orders and counts by a search", async () => {
    const { body } = await run(list, { query: { q: "order_01b@" } })
    expect(body).toMatchObject({ count: 1, counts: { all: 1, pending: 0, processing: 1 } })
  })

  it("reads past one batch of jobs, always with an explicit take", async () => {
    jobs = Array.from({ length: 1100 }, (_, i) => ({ id: `pj_${i}`, order_id: "order_01A", status: i === 1099 ? "pending" : "shipped" }))
    const { body } = await run(list, {})
    expect(body.counts).toMatchObject({ all: 1, pending: 1 })
    for (const [, config] of store.listPrintJobs.mock.calls) expect(config.take).toBeGreaterThan(15)
  })

  it("answers a bad filter with a 400 in Vietnamese", async () => {
    expect(await run(list, { query: { status: "lost" } })).toEqual({ code: 400, body: { message: "Trạng thái không hợp lệ." } })
    expect((await run(list, { query: { limit: "0" } })).code).toBe(400)
    expect(store.listPrintJobs).not.toHaveBeenCalled()
  })
})

describe("GET /admin/print-board/:orderId", () => {
  it("returns the order, or a 404", async () => {
    const found = await run(detail, { params: { orderId: "order_01A" } })
    expect(found.body.order).toMatchObject({ id: "order_01A", status: "pending" })
    expect((await run(detail, { params: { orderId: "order_x" } })).code).toBe(404)
  })
})

describe("POST /admin/print-board/:orderId", () => {
  const post = (orderId: string, body: unknown) => run(POST, { params: { orderId }, body })

  it("moves both sides in one write and returns the new state", async () => {
    const { code, body } = await post("order_01A", { status: "proof_approved" })
    expect(code).toBe(200)
    expect(body.order.status).toBe("proof_approved")
    expect(store.updatePrintJobs).toHaveBeenCalledTimes(1)
    expect(store.updatePrintJobs).toHaveBeenCalledWith({ selector: { id: ["pj_1", "pj_2"], status: ["pending"] }, data: { status: "proof_approved" } })
  })

  it("stores a trimmed tracking number, and none when it is left empty", async () => {
    await post("order_01B", { status: "shipped", tracking_number: " GHN-1 ", notes: "Giao sáng" })
    expect(store.updatePrintJobs.mock.calls[0][0].data).toEqual({ status: "shipped", tracking_number: "GHN-1", notes: "Giao sáng" })
    jobs[2].status = "processing"
    await post("order_01B", { status: "shipped", tracking_number: "  " })
    expect(store.updatePrintJobs.mock.calls[1][0].data).toEqual({ status: "shipped" })
  })

  it("leaves a job alone that someone else cancelled in the meantime", async () => {
    const write = store.updatePrintJobs.getMockImplementation()
    store.updatePrintJobs.mockImplementation((input: object) => {
      jobs[3].status = "cancelled"
      return write?.(input)
    })
    expect((await post("order_01C", { status: "proof_approved" })).body.order.status).toBe("cancelled")
  })

  it("writes nothing when the step is refused", async () => {
    jobs[1].status = "shipped"
    const cancel = await post("order_01A", { status: "cancelled" })
    const skip = await post("order_01C", { status: "delivered" })
    expect([cancel.code, skip.code]).toEqual([400, 400])
    expect(cancel.body.message).toContain("không huỷ được")
    expect(store.updatePrintJobs).not.toHaveBeenCalled()
  })

  it("rejects bad input and an order without print jobs", async () => {
    for (const body of [undefined, {}, { status: "lost" }, { status: "shipped", tracking_number: "x".repeat(65) }, { status: "shipped", tracking_number: 5 }]) {
      const res = await post("order_01A", body)
      expect(res.code).toBe(400)
      expect(res.body.message).toMatch(/không hợp lệ|tối đa/)
    }
    expect((await post("order_none", { status: "proof_approved" })).code).toBe(404)
    expect(store.updatePrintJobs).not.toHaveBeenCalled()
  })
})

describe("an order waiting for its deposit", () => {
  const payment = {
    id: "tpay_1", order_id: "order_01C", code: "DH23456789AB", plan: "deposit", percent: 50, total: 224000, due: 112000,
    released_at: null as Date | null, confirmed_total: null, confirmed_at: null, returned_total: 0,
  }
  beforeEach(() => {
    store.listTransferPayments.mockImplementation(async () => [payment])
    const plain = query.graph.getMockImplementation()
    query.graph.mockImplementation(async (q: object) => {
      const { data } = await plain?.(q)
      return { data: data.map((o: { id: string }) => (o.id === "order_01C"
        ? { ...o, status: "pending", total: 224000, payment_collections: [{ payments: [{ id: "pay_1", provider_id: "pp_sepay_deposit", amount: 224000 }] }] }
        : o)) }
    })
  })

  it("is listed as waiting and not as ready to print", async () => {
    const { body } = await run(list, { query: { status: "waiting_payment" } })
    expect(body).toMatchObject({ count: 1, counts: { all: 3, waiting_payment: 1, pending: 1 } })
    expect(body.orders[0]).toMatchObject({ status: "waiting_payment", cod_total: 112000, payment: { missing: 112000 } })
  })

  it("cannot go to print, but can be cancelled", async () => {
    const refused = await run(POST, { params: { orderId: "order_01C" }, body: { status: "proof_approved" } })
    expect(refused).toMatchObject({ code: 400, body: { message: expect.stringContaining("chưa nhận đủ tiền") } })
    expect(store.updatePrintJobs).not.toHaveBeenCalled()
    expect((await run(POST, { params: { orderId: "order_01C" }, body: { status: "cancelled" } })).code).toBe(200)
  })

  it("shows a cancelled order as cancelled and lets it only be cancelled", async () => {
    const plain = query.graph.getMockImplementation()
    query.graph.mockImplementation(async (q: object) => ({ data: (await plain?.(q)).data.map((o: object) => ({ ...o, status: "canceled" })) }))
    const { body } = await run(list, { query: { status: "cancelled" } })
    expect(body).toMatchObject({ count: 3, counts: { cancelled: 3, waiting_payment: 0, pending: 0 } })
    // The first is a COD order: its cancellation counts just the same
    for (const orderId of ["order_01A", "order_01C"]) {
      const refused = await run(POST, { params: { orderId }, body: { status: "proof_approved" } })
      expect(refused).toMatchObject({ code: 400, body: { message: expect.stringContaining("đã huỷ") } })
    }
    const one = await run(POST_JOB, { params: { id: "pj_4" }, body: { status: "proof_approved" } })
    expect(one).toMatchObject({ code: 400, body: { message: expect.stringContaining("đã huỷ") } })
    expect(store.updatePrintJobs).not.toHaveBeenCalled()
    expect((await run(POST, { params: { orderId: "order_01C" }, body: { status: "cancelled" } })).code).toBe(200)
  })

  it("lists money owed for an order whose prints were cancelled, until it went back", async () => {
    store.bankTotals.mockResolvedValue(new Map([["tpay_1", 112000]]))
    jobs[3].status = "cancelled"
    const { body } = await run(list, { query: { status: "to_return" } })
    expect(body).toMatchObject({ count: 1, counts: { all: 3, cancelled: 1, to_return: 1 } })
    expect(body.orders[0]).toMatchObject({ id: "order_01C", status: "cancelled", payment: { to_return: 112000, waiting: false } })
    store.listTransferPayments.mockImplementation(async () => [{ ...payment, returned_total: 112000 }])
    expect((await run(list, { query: { status: "to_return" } })).body).toMatchObject({ count: 0, counts: { to_return: 0 } })
  })

  it("goes to print once the bank reported the deposit", async () => {
    store.bankTotals.mockResolvedValue(new Map([["tpay_1", 112000]]))
    const moved = await run(POST, { params: { orderId: "order_01C" }, body: { status: "proof_approved" } })
    expect(moved.body.order).toMatchObject({ status: "proof_approved", cod_total: 112000 })
  })
})

describe("PUT /admin/print-board/:orderId/tracking", () => {
  const put = (orderId: string, body: unknown) => run(PUT, { params: { orderId }, body })

  it("changes only the number, and only on shipped jobs", async () => {
    jobs[0].status = "shipped"
    const { code, body } = await put("order_01A", { tracking_number: " GHN-2 " })
    expect(code).toBe(200)
    expect(store.updatePrintJobs.mock.calls).toEqual([[{ selector: { id: ["pj_1"] }, data: { tracking_number: "GHN-2" } }]])
    expect(body.order.jobs.map((j: { tracking_number: string | null }) => j.tracking_number)).toEqual(["GHN-2", null])
  })

  it("clears the number when it is empty", async () => {
    jobs[2].status = "shipped"
    await put("order_01B", { tracking_number: "" })
    expect(store.updatePrintJobs.mock.calls[0][0].data).toEqual({ tracking_number: null })
  })

  it("refuses when nothing is shipped, on bad input and for an unknown order", async () => {
    jobs[3].status = "delivered"
    expect((await put("order_01B", { tracking_number: "X" })).body.message).toContain("đang giao")
    expect((await put("order_01C", { tracking_number: "X" })).code).toBe(400)
    for (const body of [undefined, {}, { tracking_number: null }, { tracking_number: "x".repeat(65) }]) {
      expect((await put("order_01B", body)).code).toBe(400)
    }
    expect((await put("order_none", { tracking_number: "X" })).code).toBe(404)
    expect(store.updatePrintJobs).not.toHaveBeenCalled()
  })
})
