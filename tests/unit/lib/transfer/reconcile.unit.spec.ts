import { reconcile } from "../../../../src/lib/transfer/reconcile"

const saved: { ok_at: string | null; error: string | null }[] = []
const record = jest.fn()
const services: Record<string, unknown> = {
  logger: { error: jest.fn() },
  bankTransfer: { record },
  shopSettings: {
    read: async () => ({ value: { account_number: "1017588888", bank: "Vietcombank" }, secrets: { api_token: "t" } }),
    describe: async () => ({ value: { ok_at: "2026-12-31T00:00:00.000Z" } }),
    save: async (_: string, value: (typeof saved)[number]) => { saved.push(value) },
  },
}
const run = () => reconcile({ resolve: (key: string) => services[key] } as never)
const at = (date: Date) => new Date(date.getTime() + 7 * 3600_000).toISOString().slice(0, 19).replace("T", " ")
const row = (id: string, date: Date) => ({
  id, transaction_date: at(date), account_number: "1017588888", va: null, amount_in: 1000, amount_out: 0,
  transaction_content: `tien\u0000 ${id}`, reference_number: id, code: null, bank_brand_name: "Vietcombank",
})
const answer = (rows: unknown[]) => {
  global.fetch = jest.fn(async () => new Response(JSON.stringify({ data: rows, meta: { pagination: { has_more: false } } }))) as unknown as typeof fetch
}
const realFetch = global.fetch
const [nine, ten] = [new Date("2026-12-31T02:00:00Z"), new Date("2026-12-31T03:00:00Z")]

beforeEach(() => {
  saved.length = 0
  record.mockReset().mockResolvedValue({ transaction: { status: "unmatched" }, known: false })
})
afterAll(() => { global.fetch = realFetch })

describe("reconcile", () => {
  it("passes over a row that cannot be stored, goes on, and comes back to it next time", async () => {
    record.mockImplementation(async (i: { source_id: string }) => {
      if (i.source_id === "bad") throw new Error("no")
      return { transaction: { status: "unmatched" }, known: false }
    })
    answer([row("bad", nine), row("good", ten)])
    expect(await run()).toMatchObject({ ok: false, message: expect.stringContaining("chưa lưu được") })
    expect(record).toHaveBeenCalledTimes(2)
    expect(saved[0]).toMatchObject({ ok_at: nine.toISOString(), error: expect.any(String) })
  })

  it("gives up when nothing at all can be stored", async () => {
    record.mockRejectedValue(new Error("database is down"))
    answer(Array.from({ length: 20 }, (_, i) => row(`r${i}`, nine)))
    expect(await run()).toMatchObject({ ok: false })
    expect(record).toHaveBeenCalledTimes(5)
  })

  it("does not trust a time in the future", async () => {
    answer([row("later", new Date(Date.now() + 5 * 86_400_000))])
    expect(await run()).toMatchObject({ ok: true, added: 1 })
    expect(Date.parse(saved[0].ok_at ?? "")).toBeLessThanOrEqual(Date.now())
  })

  it("strips what Postgres cannot store", async () => {
    answer([row("x", nine)])
    await run()
    expect(record.mock.calls[0][0].content).toBe("tien x")
  })
})
