import { InjectTransactionManager, MedusaContext, MedusaError, MedusaService } from "@medusajs/framework/utils"
import type { InferTypeOf } from "@medusajs/framework/types"
import { classify, type ShopAccount } from "../../lib/transfer/classify"
import { codeCandidates, newCode } from "../../lib/transfer/code"
import { DAY_MS, sameTransfer, type Incoming } from "../../lib/transfer/incoming"
import { receivedOf } from "../../lib/transfer/money"
import type { TransferPlan } from "../../lib/transfer/plans"
import { lockLedger, numberOrNull, refused, type Shared } from "./ledger-lock"
import BankTransaction from "./models/bank-transaction"
import TransferPayment from "./models/transfer-payment"

export type Payment = InferTypeOf<typeof TransferPayment>
export type Transaction = InferTypeOf<typeof BankTransaction>
/** Money an admin captured in Medusa's own order page counts as confirmed by hand */
const IN_MEDUSA = { confirmed_by: "Medusa", confirmed_note: "Ghi nhận thanh toán trong trang đơn hàng" }
export type Recorded = { transaction: Transaction; known: boolean } | { transaction: null; known: false }

class BankTransferService extends MedusaService({ TransferPayment, BankTransaction }) {
  /** The order's payment, made on first asking. Asking twice at once gives the same one */
  @InjectTransactionManager()
  async open(
    input: { order_id: string; plan: TransferPlan; percent: number | null; total: number; due: number; prefix: string },
    @MedusaContext() shared: Shared = {}
  ): Promise<Payment> {
    await lockLedger(shared)
    const [existing] = await this.listTransferPayments({ order_id: input.order_id }, { take: 1 }, shared)
    if (existing) return existing
    const { prefix, ...rest } = input
    return this.createTransferPayments(
      { ...rest, code: newCode(prefix), released_at: input.due <= 0 ? new Date() : null }, shared
    )
  }

  /**
   * The one place where money lets an order go to print. `order` is how Medusa has it now: an edit may have
   * made it dearer than the amounts stored here. An order once let through never goes back to waiting.
   */
  @InjectTransactionManager()
  async check(id: string, order: { total: number; due: number; captured: number; refunded: number }, @MedusaContext() shared: Shared = {}): Promise<Payment> {
    await lockLedger(shared)
    const payment = await this.retrieveTransferPayment(id, {}, shared)
    const reported = receivedOf(await this.bankTotal(id, shared), numberOrNull(payment.confirmed_total))
    const byHand = order.captured > reported ? { ...IN_MEDUSA, confirmed_total: order.captured, confirmed_at: new Date() } : {}
    if (payment.released_at) return this.updateTransferPayments({ id, ...byHand }, shared)
    // A refund makes the order cheaper in Medusa too, so money that went back must not count as enough for it
    const held = Math.max(reported, order.captured) - Math.max(order.refunded, Number(payment.returned_total))
    const enough = held >= order.due
    const released_at = enough ? new Date() : null
    return this.updateTransferPayments({ id, total: order.total, due: order.due, released_at, ...byHand }, shared)
  }

  /**
   * Writes down one transaction and decides what it is, in one database transaction. The same one
   * coming again, by either way, changes nothing. `onlyOwn` leaves out other accounts' money that names no order.
   */
  @InjectTransactionManager()
  async record(
    incoming: Incoming, account: ShopAccount, options: { onlyOwn?: boolean } = {}, @MedusaContext() shared: Shared = {}
  ): Promise<Recorded> {
    await lockLedger(shared)
    const { source, source_id, ...facts } = incoming
    const idField = source === "webhook" ? "webhook_id" : "api_id"

    const [seen] = await this.listBankTransactions({ [idField]: source_id }, { take: 1 }, shared)
    if (seen) return { transaction: seen, known: true }

    const near = {
      [idField]: null, direction: facts.direction,
      happened_at: { $gte: new Date(+facts.happened_at - DAY_MS), $lte: new Date(+facts.happened_at + DAY_MS) },
    }
    const others = await this.listBankTransactions(near, { take: 1000, order: { happened_at: "ASC" } }, shared)
    const twin = others.find((t) => sameTransfer({ ...t, amount: Number(t.amount), happened_at: new Date(t.happened_at) }, facts))
    if (twin) {
      const transaction = await this.updateBankTransactions({ id: twin.id, [idField]: source_id }, shared)
      return { transaction, known: true }
    }

    const payment = await this.findPayment(facts, shared)
    const status = classify(facts, account, payment !== null)
    if (options.onlyOwn && status === "wrong_account" && !payment) return { transaction: null, known: false }
    const counts = status === "matched" && payment !== null
    const transaction = await this.createBankTransactions({
      ...facts, [idField]: source_id, status, order_id: payment?.order_id ?? null,
      transfer_payment_id: counts ? payment.id : null,
      review: counts && payment.confirmed_total !== null,
    }, shared)
    if (counts) await this.updateTransferPayments({ id: payment.id, unsettled: true }, shared)
    return { transaction, known: false }
  }

  /** `code` is SePay's own reading: one code, perhaps cut short. So everything is searched, and a memo naming two orders is nobody's */
  private async findPayment(facts: Pick<Incoming, "code" | "content" | "description">, shared: Shared): Promise<Payment | null> {
    const code = [...new Set([facts.code, facts.content, facts.description].flatMap(codeCandidates))]
    const found = code.length > 0 ? await this.listTransferPayments({ code }, { take: 2 }, shared) : []
    return found.length === 1 ? found[0] : null
  }

  @InjectTransactionManager()
  async assign(transactionId: string, paymentId: string, by: string, @MedusaContext() shared: Shared = {}): Promise<void> {
    await lockLedger(shared)
    const transaction = await this.oneTransaction(transactionId, shared)
    if (transaction.direction !== "in" || transaction.status === "matched") {
      throw refused("Khoản này không gán được nữa. Hãy tải lại để xem trạng thái mới nhất.")
    }
    const payment = await this.retrieveTransferPayment(paymentId, {}, shared)
    await this.updateBankTransactions({
      id: transaction.id, status: "matched", transfer_payment_id: payment.id, order_id: payment.order_id,
      handled_by: by, review: payment.confirmed_total !== null,
    }, shared)
    await this.updateTransferPayments({ id: payment.id, unsettled: true }, shared)
  }

  /** Income that has nothing to do with an order of this store */
  @InjectTransactionManager()
  async setAside(transactionId: string, by: string, @MedusaContext() shared: Shared = {}): Promise<void> {
    await lockLedger(shared)
    const { id, status } = await this.oneTransaction(transactionId, shared)
    if (status !== "unmatched" && status !== "wrong_account") throw refused("Khoản này đã được xử lý. Hãy tải lại trang.")
    await this.updateBankTransactions({ id, status: "ignored", handled_by: by }, shared)
  }

  /** Answers whether a transaction is the money an admin had already confirmed, or more on top of it */
  @InjectTransactionManager()
  async review(transactionId: string, isExtra: boolean, by: string, @MedusaContext() shared: Shared = {}): Promise<string> {
    await lockLedger(shared)
    const transaction = await this.oneTransaction(transactionId, shared)
    if (!transaction.review || !transaction.transfer_payment_id) throw refused("Khoản này đã được xử lý. Hãy tải lại trang.")
    const payment = await this.retrieveTransferPayment(transaction.transfer_payment_id, {}, shared)
    await this.updateBankTransactions({ id: transaction.id, review: false, handled_by: by }, shared)
    if (isExtra) {
      const confirmed_total = Number(payment.confirmed_total ?? 0) + Number(transaction.amount)
      await this.updateTransferPayments({ id: payment.id, confirmed_total, unsettled: true }, shared)
    }
    return payment.id
  }

  @InjectTransactionManager()
  async confirm(paymentId: string, total: number, note: string, by: string, @MedusaContext() shared: Shared = {}): Promise<void> {
    await lockLedger(shared)
    const payment = await this.retrieveTransferPayment(paymentId, {}, shared)
    if (payment.released_at) throw refused("Đơn này đã đủ tiền rồi. Hãy tải lại để xem trạng thái mới nhất.")
    if (total < Number(payment.due)) throw refused("Số tiền đã nhận phải từ số cần chuyển trở lên.")
    const now = new Date()
    await this.updateTransferPayments({
      id: payment.id, confirmed_total: total, confirmed_note: note, confirmed_by: by, confirmed_at: now, released_at: now, unsettled: true,
    }, shared)
  }

  /** `before` is what the admin's screen showed as already returned, so a double click records it once */
  @InjectTransactionManager()
  async markReturned(
    paymentId: string, amount: number, before: number, note: string, by: string, @MedusaContext() shared: Shared = {}
  ): Promise<void> {
    await lockLedger(shared)
    const payment = await this.retrieveTransferPayment(paymentId, {}, shared)
    if (Number(payment.returned_total) !== before) throw refused("Số tiền trả lại vừa thay đổi. Hãy tải lại trang.")
    await this.updateTransferPayments({
      id: payment.id, returned_total: before + amount, returned_note: note, returned_by: by, returned_at: new Date(),
    }, shared)
  }

  /**
   * The order has been brought in line with `received`. More that came in meanwhile, or money Medusa could not
   * take, keeps the payment open for another round
   */
  @InjectTransactionManager()
  async settled(
    id: string, result: { received: number; owed: number; unrecorded: number }, @MedusaContext() shared: Shared = {}
  ): Promise<void> {
    await lockLedger(shared)
    const payment = await this.retrieveTransferPayment(id, {}, shared)
    const now = receivedOf(await this.bankTotal(id, shared), numberOrNull(payment.confirmed_total))
    const { received, owed, unrecorded } = result
    await this.updateTransferPayments({ id, owed, unrecorded, unsettled: now > received || unrecorded > 0 }, shared)
  }

  /** Sum of what the bank reported per payment */
  async bankTotals(paymentIds: string[], shared: Shared = {}): Promise<Map<string, number>> {
    const sums = new Map<string, number>()
    if (paymentIds.length === 0) return sums
    const rows = await this.listBankTransactions(
      { transfer_payment_id: paymentIds, status: "matched" }, { select: ["id", "transfer_payment_id", "amount"], take: 100_000 }, shared
    )
    for (const r of rows) {
      const id = r.transfer_payment_id as string
      sums.set(id, (sums.get(id) ?? 0) + Number(r.amount))
    }
    return sums
  }

  private async oneTransaction(id: string, shared: Shared): Promise<Transaction> {
    const [transaction] = await this.listBankTransactions({ id }, { take: 1 }, shared)
    if (!transaction) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy giao dịch này.")
    return transaction
  }

  private async bankTotal(id: string, shared: Shared): Promise<number> {
    return (await this.bankTotals([id], shared)).get(id) ?? 0
  }
}

export default BankTransferService
