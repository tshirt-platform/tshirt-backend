import { changesAfterEdit } from "../../../../src/lib/print-board/follow-edit"
import type { JobDetail } from "../../../../src/lib/print-board/view"

const job = (id: string, status: JobDetail["status"], quantity = 2, notes: string | null = null) =>
  ({ id, order_id: "o", order_item_id: `i-${id}`, status, quantity, notes })

describe("print jobs of an order that was edited", () => {
  it("are cancelled or changed while nothing has been printed", () => {
    const jobs = [job("gone", "pending"), job("fewer", "proof_approved"), job("same", "pending"), job("zero", "pending")]
    expect(changesAfterEdit(jobs, new Map([["i-fewer", 1], ["i-same", 2], ["i-zero", 0]]))).toEqual([
      { ids: ["gone"], data: { status: "cancelled" } },
      { ids: ["fewer"], data: { quantity: 1 } },
      { ids: ["zero"], data: { status: "cancelled" } },
    ])
  })

  it("only get a note, once, when they are being printed already", () => {
    const [change] = changesAfterEdit([job("busy", "processing", 2, "Gấp")], new Map())
    expect(change.data.notes).toMatch(/^Gấp\nĐơn đã được sửa sau khi bắt đầu in/)
    expect(changesAfterEdit([job("busy", "processing", 2, change.data.notes)], new Map())).toEqual([])
    expect(changesAfterEdit([job("sent", "shipped"), job("off", "cancelled")], new Map())).toEqual([])
  })

  it("leave jobs alone that know no line", () => {
    expect(changesAfterEdit([{ ...job("old", "pending"), order_item_id: null }], new Map())).toEqual([])
  })
})
