import { flushEmails } from "../../../../src/lib/emails/send"
import { readSettings } from "../../../../src/lib/emails/settings"
import { SendFailure } from "../../../../src/lib/emails/failures"
import * as deps from "../../../../src/lib/emails/deps"
import * as order from "../../../../src/lib/emails/order"
import * as smtp from "../../../../src/lib/emails/smtp"
import { DEFAULT_BRAND, loadBrand } from "../../../../src/lib/shop-brand"

jest.mock("../../../../src/lib/shop-brand", () => ({ ...jest.requireActual("../../../../src/lib/shop-brand"), loadBrand: jest.fn() }))
jest.mock("../../../../src/lib/emails/deps")
jest.mock("../../../../src/lib/emails/order")
jest.mock("../../../../src/lib/emails/smtp", () => ({ ...jest.requireActual("../../../../src/lib/emails/smtp"), openMailbox: jest.fn(), sendMessage: jest.fn() }))

const row = (id: string, over: object = {}) => ({ id, kind: "order_placed", order_id: "order_1", attempts: 1, resends: 0, by_hand: false, created_at: new Date(), ...over })
const scope = { resolve: () => ({ warn: jest.fn() }) } as unknown as deps.Scope
const endings = new Map<string, { state: string }>()
let rows: object[] = []

beforeEach(() => {
  jest.resetAllMocks()
  endings.clear()
  const settings = { ...readSettings({ enabled: true }), from_address: "don@shop.vn", store_url: "https://shop.vn" }
  jest.mocked(deps.loadEmails).mockResolvedValue({ settings, since: { all: new Date(0).toISOString(), kinds: {} }, password: "", hint: null, locked: false })
  jest.mocked(deps.emailLog).mockReturnValue({
    claim: async () => rows.shift() ?? null, finish: async (id: string, end: { state: string }) => void endings.set(id, end),
  } as never)
  jest.mocked(smtp.openMailbox).mockResolvedValue({ smtp: settings.smtp, password: "", address: null })
  jest.mocked(loadBrand).mockResolvedValue(DEFAULT_BRAND)
  jest.mocked(order.loadFacts).mockResolvedValue({ email: "mai@example.com", filled: { values: {}, items: [] } })
  jest.mocked(order.loadSnapshot).mockResolvedValue({ created_at: new Date(), canceled: true, canceled_at: new Date(), jobs: [], transfer: null })
})

describe("an email that no longer fits its order", () => {
  it("is skipped with a reason, also when everything that failed is sent again", async () => {
    rows = [row("first"), row("bulk", { resends: 1 }), row("old", { kind: "new_order", resends: 1, created_at: new Date(Date.now() - 5 * 24 * 3600_000) })]
    await flushEmails(scope)
    expect(smtp.sendMessage).not.toHaveBeenCalled()
    expect([...endings.values()].map((e) => e.state)).toEqual(["skipped", "skipped", "skipped"])
    expect(endings.get("bulk")).toMatchObject({ error: expect.stringContaining("huỷ") })
  })
  it("goes out when an admin asked for this very one", async () => {
    rows = [row("mine", { resends: 1, by_hand: true })]
    await flushEmails(scope)
    expect(smtp.sendMessage).toHaveBeenCalledTimes(1)
    expect(endings.get("mine")).toEqual({ state: "sent" })
  })
})

describe("when sending fails", () => {
  const many = () => Array.from({ length: 10 }, (_, i) => row(`r${i}`, { kind: "cancelled" }))
  it("leaves the rest of the queue alone in an outage", async () => {
    rows = many()
    jest.mocked(smtp.sendMessage).mockRejectedValue(new SendFailure("later", "x", "", true))
    await flushEmails(scope)
    expect([...endings.values()].map((e) => e.state)).toEqual(["pending"])
  })
  it("leaves it alone too when the mail server's name cannot be used any more", async () => {
    rows = many()
    jest.mocked(smtp.openMailbox).mockRejectedValue(new SendFailure("setup", "x"))
    await flushEmails(scope)
    expect(endings.size).toBe(1)
  })
  it("goes past one bad address, and stops when several in a row fail", async () => {
    rows = many()
    jest.mocked(smtp.sendMessage).mockRejectedValueOnce(new SendFailure("refused", "x")).mockResolvedValueOnce().mockRejectedValue(new SendFailure("refused", "x"))
    await flushEmails(scope)
    expect([...endings.values()].map((e) => e.state)).toEqual(["failed", "sent", "failed", "failed", "failed"])
    expect(smtp.openMailbox).toHaveBeenCalledTimes(1)
  })
})
