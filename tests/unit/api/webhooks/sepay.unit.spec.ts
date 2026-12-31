import { Readable } from "node:stream"
import { POST } from "../../../../src/api/webhooks/sepay/route"
import { settleLater } from "../../../../src/lib/transfer/settle"
import { sign } from "../../../../src/lib/transfer/signature"

jest.mock("../../../../src/lib/transfer/settle", () => ({ settleLater: jest.fn() }))

const KEY = "khoa-webhook-0123456789"
const record = jest.fn()
const read = jest.fn()
const logger = { error: jest.fn() }
const payload = { id: 7, accountNumber: "1017588888", transferType: "in", transferAmount: 112000, content: "DH7K3MX9QWAE", transactionDate: "2026-12-31 11:08:33" }
const now = () => String(Math.floor(Date.now() / 1000))

async function send(body: string, headers: Record<string, string>) {
  const req = Object.assign(Readable.from([Buffer.from(body)]), {
    headers, get: (name: string) => headers[name],
    scope: { resolve: (key: string) => ({ bankTransfer: { record }, shopSettings: { read }, logger })[key] },
  })
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() }
  await POST(req as never, res as never)
  return { code: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] }
}
function signed(body = JSON.stringify(payload), key = KEY, at = now()) {
  return send(body, { "x-sepay-signature": sign(key, at, body), "x-sepay-timestamp": at })
}

beforeEach(() => {
  jest.clearAllMocks()
  read.mockResolvedValue({ value: { account_number: "1017588888", virtual_account: "" }, secrets: { webhook_key: KEY } })
  record.mockResolvedValue({ transaction: { status: "matched", order_id: "order_1" }, known: false })
})

describe("POST /webhooks/sepay", () => {
  it("records a signed transaction, answers, and settles the order", async () => {
    expect(await signed()).toEqual({ code: 200, body: { success: true } })
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ source_id: "7", amount: 112000 }), { number: "1017588888", virtual: "" })
    expect(settleLater).toHaveBeenCalledWith(expect.anything(), "order_1")
  })

  it("accepts the API key way too", async () => {
    expect((await send(JSON.stringify(payload), { authorization: `Apikey ${KEY}` })).code).toBe(200)
  })

  it("does no work at all for a request that is not signed", async () => {
    expect((await send(JSON.stringify(payload), {})).code).toBe(401)
    expect(read).not.toHaveBeenCalled()
  })

  it("refuses a wrong key, an old or future time, a changed body and a wrong API key", async () => {
    const body = JSON.stringify(payload)
    const at = now()
    const changed = { "x-sepay-signature": sign(KEY, at, body), "x-sepay-timestamp": at }
    const answers = [
      await signed(body, "khoa-khac-0123456789"), await signed(body, KEY, String(Number(at) - 301)), await signed(body, KEY, String(Number(at) + 301)),
      await signed(body, KEY, "abc"), await send(body.replace("112000", "999000"), changed), await send(body, { authorization: "Apikey sai" }),
    ]
    expect(answers.map((a) => a.code)).toEqual([401, 401, 401, 401, 401, 401])
    expect(record).not.toHaveBeenCalled()
  })

  it("refuses everything while no key is set, an empty one included", async () => {
    for (const secrets of [{}, { webhook_key: "" }]) {
      read.mockResolvedValue({ value: {}, secrets })
      expect((await signed(undefined, "")).code).toBe(401)
      expect((await signed()).code).toBe(401)
    }
    read.mockResolvedValue(null)
    expect((await signed()).code).toBe(401)
  })

  it("answers SePay's test without writing it down", async () => {
    expect(await signed(JSON.stringify({ ...payload, id: 0 }))).toMatchObject({ code: 200, body: { success: true } })
    expect(record).not.toHaveBeenCalled()
  })

  it("asks for another try when it could not be saved, and says so in the log", async () => {
    record.mockRejectedValue(new Error("database gone"))
    expect((await signed()).code).toBe(500)
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining("database gone"))
  })

  it("says yes to a repeat without settling again", async () => {
    record.mockResolvedValue({ transaction: { status: "matched", order_id: "order_1" }, known: true })
    expect((await signed()).code).toBe(200)
    expect(settleLater).not.toHaveBeenCalled()
  })

  it("refuses a body that is no transaction or too large", async () => {
    expect((await signed("a=1&b=2")).code).toBe(400)
    expect((await signed("x".repeat(70_000))).code).toBe(413)
  })
})
