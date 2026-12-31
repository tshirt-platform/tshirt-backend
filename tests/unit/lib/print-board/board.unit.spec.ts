import type { PrintJobStatus } from "@tshirt-platform/shared"
import { countByStatus, deriveStatus, groupByOrder, planMove, type JobRow } from "../../../../src/lib/print-board/board"

const job = (id: string, status: PrintJobStatus, order_id = "order_1"): JobRow => ({ id, order_id, status })
const jobs = (...statuses: PrintJobStatus[]) => statuses.map((s, i) => job(`pj_${i + 1}`, s))

describe("deriveStatus", () => {
  it.each<[PrintJobStatus[], PrintJobStatus]>([
    [["shipped", "processing"], "processing"],
    [["delivered", "delivered"], "delivered"],
    [["cancelled", "shipped"], "shipped"],
    [["cancelled", "cancelled"], "cancelled"],
  ])("%j is %s", (statuses, expected) => {
    expect(deriveStatus(jobs(...statuses))).toBe(expected)
  })
})

describe("groupByOrder", () => {
  it("gives one entry per order, newest first, with counts per derived status", () => {
    const groups = groupByOrder([
      job("a", "pending", "order_01A"), job("b", "proof_approved", "order_01B"),
      job("c", "processing", "order_01A"), job("d", "cancelled", "order_01C"),
    ])
    expect(groups.map((g) => [g.orderId, g.status, g.jobs.length])).toEqual([
      ["order_01C", "cancelled", 1], ["order_01B", "proof_approved", 1], ["order_01A", "pending", 2],
    ])
    expect(countByStatus(groups)).toEqual({
      all: 3, waiting_payment: 0, to_return: 0, pending: 1, proof_approved: 1, processing: 0, shipped: 0, delivered: 0, cancelled: 1,
    })
  })
})

describe("orders waiting for a transfer", () => {
  it("stand in front of the print steps, unless they were printed anyway or cancelled", () => {
    const groups = groupByOrder([
      job("a", "pending", "order_01A"), job("b", "processing", "order_01B"), job("c", "cancelled", "order_01C"),
    ], new Set(["order_01A", "order_01B", "order_01C"]))
    expect(groups.map((g) => g.status)).toEqual(["cancelled", "processing", "waiting_payment"])
    expect(countByStatus(groups)).toMatchObject({ all: 3, waiting_payment: 1, pending: 0 })
  })
})

it("shows an order that was cancelled as cancelled, wherever its prints are", () => {
  const groups = groupByOrder([job("a", "pending", "order_01A"), job("b", "processing", "order_01B")], new Set(["order_01A"]), new Set(["order_01A", "order_01B"]))
  expect(groups.map((g) => g.status)).toEqual(["cancelled", "cancelled"])
})

describe("planMove", () => {
  it("moves every live job and leaves cancelled ones alone", () => {
    expect(planMove(jobs("pending", "cancelled", "pending"), "proof_approved")).toEqual({ ids: ["pj_1", "pj_3"], from: ["pending"] })
  })

  it("moves only the jobs directly before the target", () => {
    expect(planMove(jobs("pending", "proof_approved"), "proof_approved")).toEqual({ ids: ["pj_1"], from: ["pending"] })
    expect(planMove(jobs("pending", "proof_approved"), "processing")).toEqual({ ids: ["pj_2"], from: ["proof_approved"] })
  })

  it("refuses when no job can take the step, naming both steps", () => {
    const plan = planMove(jobs("pending", "pending"), "shipped")
    expect(plan).toEqual({ error: expect.stringContaining("“Chờ duyệt bản in”, không chuyển sang “Đang giao”") })
    expect(planMove(jobs("shipped"), "pending")).toHaveProperty("error")
  })

  it("cancels the whole order or nothing", () => {
    expect(planMove(jobs("pending", "processing"), "cancelled")).toEqual({ ids: ["pj_1", "pj_2"], from: ["pending", "processing"] })
    expect(planMove(jobs("processing", "shipped"), "cancelled")).toEqual({ error: expect.stringContaining("không huỷ được") })
  })

  it("refuses any move of a cancelled order", () => {
    expect(planMove(jobs("cancelled"), "proof_approved")).toEqual({ error: expect.stringContaining("đã huỷ") })
  })
})
