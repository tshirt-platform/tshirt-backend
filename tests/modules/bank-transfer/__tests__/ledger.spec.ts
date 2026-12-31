import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import type BankTransferService from "../../../../src/modules/bank-transfer/service"
import type { Payment } from "../../../../src/modules/bank-transfer/service"
import BankTransaction from "../../../../src/modules/bank-transfer/models/bank-transaction"
import TransferPayment from "../../../../src/modules/bank-transfer/models/transfer-payment"
import type { Incoming } from "../../../../src/lib/transfer/incoming"

const ACCOUNT = { number: "1017588888", virtual: "" }
let n = 0
const incoming = (over: Partial<Incoming> = {}): Incoming => {
  n += 1
  return {
    source: "webhook", source_id: String(n), bank: "Vietcombank", account_number: ACCOUNT.number, sub_account: "", direction: "in",
    amount: 112000, code: null, content: "", description: "", reference: `FT${n}`, happened_at: new Date("2026-12-31T04:00:00Z"), ...over,
  }
}

jest.setTimeout(60_000)

moduleIntegrationTestRunner<BankTransferService>({
  moduleName: "bankTransfer",
  resolve: "./src/modules/bank-transfer",
  moduleModels: [BankTransaction, TransferPayment],
  testSuite: ({ service }) => {
    const open = (order_id = "order_1") =>
      service.open({ order_id, plan: "deposit", percent: 50, total: 224000, due: 112000, prefix: "DH" })
    const totalOf = async (p: Payment) => (await service.bankTotals([p.id])).get(p.id) ?? 0
    /** What settling an order asks: is there enough for the order as it is now? */
    const released = async (p: Payment, order = { total: 224000, due: 112000, captured: 0, refunded: 0 }) =>
      (await service.check(p.id, order)).released_at !== null

    describe("the ledger", () => {
      it("opens one payment per order, also when asked many times at once", async () => {
        const all = await Promise.all(Array.from({ length: 8 }, () => open()))
        expect(new Set(all.map((p) => p.code)).size).toBe(1)
        expect(await service.listTransferPayments()).toHaveLength(1)
      })

      it("counts a repeated webhook once, also when both arrive at the same time", async () => {
        const p = await open()
        const same = incoming({ content: p.code })
        const results = await Promise.all(Array.from({ length: 10 }, () => service.record(same, ACCOUNT)))
        expect(results.filter((r) => !r.known)).toHaveLength(1)
        expect(await totalOf(p)).toBe(112000)
        expect(await released(p)).toBe(true)
      })

      it("adds up several different transfers that arrive at once", async () => {
        const p = await open()
        await Promise.all(Array.from({ length: 8 }, () => service.record(incoming({ content: p.code, amount: 10000 }), ACCOUNT)))
        expect(await totalOf(p)).toBe(80000)
        expect(await released(p)).toBe(false)
        await service.record(incoming({ content: p.code, amount: 32000 }), ACCOUNT)
        expect(await released(p)).toBe(true)
      })

      it("knows a transfer reported by webhook and by reconciliation as one, in either order", async () => {
        const p = await open()
        for (const [first, second] of [["webhook", "api"], ["api", "webhook"]] as const) {
          const a = incoming({ source: first, source_id: `${first}-1-${n}`, content: p.code, amount: 10000 })
          const b = { ...a, source: second, source_id: `${second}-2-${n}` }
          await Promise.all([service.record(a, ACCOUNT), service.record(b, ACCOUNT)])
          await service.record(b, ACCOUNT)
        }
        expect(await totalOf(p)).toBe(20000)
      })

      it("keeps two equal transfers with different references apart", async () => {
        const p = await open()
        await service.record(incoming({ content: p.code, amount: 10000 }), ACCOUNT)
        await service.record(incoming({ content: p.code, amount: 10000, source: "api", source_id: "uuid" }), ACCOUNT)
        expect(await totalOf(p)).toBe(20000)
      })

      it("finds the code in the memo when SePay read none or a wrong one, and guesses nothing from two codes", async () => {
        const [p, q] = [await open(), await open("order_2")]
        expect((await service.record(incoming({ code: p.code.slice(0, 8), content: `CT ${p.code.toLowerCase()}` }), ACCOUNT)).transaction?.order_id).toBe("order_1")
        for (const code of [null, p.code]) {
          expect((await service.record(incoming({ code, content: `${p.code} ${q.code}` }), ACCOUNT)).transaction?.status).toBe("unmatched")
        }
        expect((await service.record(incoming({ code: p.code, content: "MBVCB", description: q.code }), ACCOUNT)).transaction?.status).toBe("unmatched")
        expect((await service.record(incoming({ code: q.code, content: q.code, description: q.code }), ACCOUNT)).transaction?.order_id).toBe("order_2")
      })

      it("writes down but does not count unknown codes, other accounts and money going out", async () => {
        const p = await open()
        const kinds = [incoming({ content: "tien an" }), incoming({ content: p.code, account_number: "999" }), incoming({ content: p.code, direction: "out" })]
        const statuses: (string | undefined)[] = []
        for (const k of kinds) statuses.push((await service.record(k, ACCOUNT)).transaction?.status)
        expect(statuses).toEqual(["unmatched", "wrong_account", "outgoing"])
        expect(await totalOf(p)).toBe(0)
        expect(await service.record(incoming({ account_number: "999" }), ACCOUNT, { onlyOwn: true })).toEqual({ transaction: null, known: false })
      })

      it("lets an admin assign a transfer once", async () => {
        const p = await open()
        const { transaction } = await service.record(incoming({ content: "quen ma" }), ACCOUNT)
        if (!transaction) throw new Error("not recorded")
        const tries = await Promise.allSettled([1, 2, 3].map(() => service.assign(transaction.id, p.id, "a@example.com")))
        expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(1)
        expect(await totalOf(p)).toBe(112000)
        expect(await released(p)).toBe(true)
        await expect(service.setAside(transaction.id, "a@example.com")).rejects.toThrow("đã được xử lý")
      })

      it("asks about a transfer that comes after a confirmation by hand, and adds it only when told", async () => {
        const p = await open()
        await expect(service.confirm(p.id, 1000, "ghi chú", "a@example.com")).rejects.toThrow("trở lên")
        await service.confirm(p.id, 112000, "thấy trên app", "a@example.com")
        await expect(service.confirm(p.id, 112000, "lần nữa", "a@example.com")).rejects.toThrow("đã đủ tiền")
        const { transaction } = await service.record(incoming({ content: p.code }), ACCOUNT)
        expect(transaction?.review).toBe(true)
        await service.review(transaction?.id ?? "", true, "a@example.com")
        expect(Number((await service.retrieveTransferPayment(p.id)).confirmed_total)).toBe(224000)
        await expect(service.review(transaction?.id ?? "", true, "a@example.com")).rejects.toThrow("đã được xử lý")
      })

      it("compares with the order as it is now, and never takes back what was let through", async () => {
        const p = await open()
        await service.record(incoming({ content: p.code }), ACCOUNT)
        expect(await released(p, { total: 423000, due: 212000, captured: 0, refunded: 0 })).toBe(false)
        expect(Number((await service.retrieveTransferPayment(p.id)).due)).toBe(212000)
        expect(await released(p)).toBe(true)
        expect(await released(p, { total: 423000, due: 212000, captured: 0, refunded: 0 })).toBe(true)
      })

      it("asks about a transfer that comes after a capture by hand in Medusa", async () => {
        const p = await open()
        expect(await released(p, { total: 224000, due: 112000, captured: 112000, refunded: 0 })).toBe(true)
        expect((await service.record(incoming({ content: p.code }), ACCOUNT)).transaction?.review).toBe(true)
        expect(await service.retrieveTransferPayment(p.id)).toMatchObject({ confirmed_by: "Medusa" })
      })

      it("does not take our own captures for ones made by hand", async () => {
        const p = await open()
        await service.record(incoming({ content: p.code }), ACCOUNT)
        await service.check(p.id, { total: 224000, due: 112000, captured: 112000, refunded: 0 })
        expect((await service.retrieveTransferPayment(p.id)).confirmed_total).toBeNull()
        expect((await service.record(incoming({ content: p.code, amount: 5000 }), ACCOUNT)).transaction?.review).toBe(false)
      })

      it("does not print for a part-payment that went back, though the refund made the order cheaper", async () => {
        const p = await open()
        await service.record(incoming({ content: p.code, amount: 60000 }), ACCOUNT)
        expect(await released(p, { total: 224000, due: 112000, captured: 60000, refunded: 0 })).toBe(false)
        expect(await released(p, { total: 120000, due: 60000, captured: 60000, refunded: 60000 })).toBe(false)
      })

      it("stays open while Medusa has no place for the money, and remembers what is owed", async () => {
        const p = await open()
        await service.record(incoming({ content: p.code }), ACCOUNT)
        await service.settled(p.id, { received: 112000, owed: 7000, unrecorded: 112000 })
        const [row] = await service.listTransferPayments({ owed: { $gt: 0 } })
        expect([row.unsettled, Number(row.unrecorded), Number(row.owed)]).toEqual([true, 112000, 7000])
        await service.settled(p.id, { received: 112000, owed: 0, unrecorded: 0 })
        expect(await service.listTransferPayments({ unsettled: true })).toHaveLength(0)
      })

      it("writes money given back once on a double click", async () => {
        const p = await open()
        const tries = await Promise.allSettled([1, 2].map(() => service.markReturned(p.id, 5000, 0, "đã trả", "a@example.com")))
        expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(1)
        expect(Number((await service.retrieveTransferPayment(p.id)).returned_total)).toBe(5000)
      })

      it("stays open for another round when money came in while Medusa was capturing", async () => {
        const p = await open()
        await service.record(incoming({ content: p.code, amount: 50000 }), ACCOUNT)
        await service.record(incoming({ content: p.code, amount: 30000 }), ACCOUNT)
        await service.settled(p.id, { received: 50000, owed: 0, unrecorded: 0 })
        expect((await service.retrieveTransferPayment(p.id)).unsettled).toBe(true)
        await service.settled(p.id, { received: 80000, owed: 0, unrecorded: 0 })
        expect((await service.retrieveTransferPayment(p.id)).unsettled).toBe(false)
      })
    })
  },
})
