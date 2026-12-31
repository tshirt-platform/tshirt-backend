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
type Change = Partial<Pick<Payment, "confirmed_by" | "confirmed_note" | "confirmed_at" | "unsettled">>
  & { total?: number; due?: number; confirmed_total?: number }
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

  /** The order was edited before it was paid */
  @InjectTransactionManager()
  async reprice(id: string, total: number, due: number, @MedusaContext() shared: Shared = {}): Promise<Payment> {
    await lockLedger(shared)
    const payment = await this.retrieveTransferPayment(id, {}, shared)
    if (payment.released_at) return payment
    return this.apply(payment, { total, due }, shared)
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
    if (counts) await this.apply(payment, { unsettled: true }, shared)
    return { transaction, known: false }
  }

  /** `code` is SePay's own reading and may be cut short, so the memo itself is searched too. Two orders in one memo is nobody's */
  private async findPayment(facts: Pick<Incoming, "code" | "content" | "description">, shared: Shared): Promise<Payment | null> {
    for (const text of [facts.code, facts.content, facts.description]) {
      const code = codeCandidates(text)
      const found = code.length > 0 ? await this.listTransferPayments({ code }, { take: 2 }, shared) : []
      if (found.length > 0) return found.length === 1 ? found[0] : null
    }
    return null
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
    await this.apply(payment, { unsettled: true }, shared)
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
      await this.apply(payment, { confirmed_total, unsettled: true }, shared)
    }
    return payment.id
  }

  @InjectTransactionManager()
  async confirm(paymentId: string, total: number, note: string, by: string, @MedusaContext() shared: Shared = {}): Promise<void> {
    await lockLedger(shared)
    const payment = await this.retrieveTransferPayment(paymentId, {}, shared)
    if (payment.released_at) throw refused("Đơn này đã đủ tiền rồi. Hãy tải lại để xem trạng thái mới nhất.")
    if (total < Number(payment.due)) throw refused("Số tiền đã nhận phải từ số cần chuyển trở lên.")
    await this.apply(payment, {
      confirmed_total: total, confirmed_note: note, confirmed_by: by, confirmed_at: new Date(), unsettled: true,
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

  /** Medusa now shows `captured`. Something that came in meanwhile keeps the payment open for another round */
  @InjectTransactionManager()
  async settled(paymentId: string, received: number, captured: number, @MedusaContext() shared: Shared = {}): Promise<void> {
    await lockLedger(shared)
    const payment = await this.retrieveTransferPayment(paymentId, {}, shared)
    const now = receivedOf((await this.bankTotals([paymentId], shared)).get(paymentId) ?? 0, numberOrNull(payment.confirmed_total), captured)
    await this.updateTransferPayments({
      id: paymentId, unsettled: now > received,
      ...(!payment.released_at && now >= Number(payment.due) ? { released_at: new Date() } : {}),
    }, shared)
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

  /** Every change to a payment ends here: enough money lets the order go to print, and it never goes back to waiting */
  private async apply(payment: Payment, change: Change, shared: Shared): Promise<Payment> {
    const next = { ...payment, ...change }
    const received = receivedOf((await this.bankTotals([payment.id], shared)).get(payment.id) ?? 0, numberOrNull(next.confirmed_total))
    const released_at = payment.released_at ?? (received >= Number(next.due) ? new Date() : null)
    return this.updateTransferPayments({ id: payment.id, ...change, released_at }, shared)
  }
}

export default BankTransferService
