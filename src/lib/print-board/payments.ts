import type { Payment } from "../../modules/bank-transfer/service"
import { ledger, type Scope } from "../transfer/deps"
import { orderMoney, type MoneyOrder } from "../transfer/order-payment"
import { openPayment, paymentState, type PaymentState } from "../transfer/payment"
import type { TransferPlan } from "../transfer/plans"

/** Where the money of an order paid by transfer stands */
export interface BoardPayment extends PaymentState {
  plan: TransferPlan
  code: string
  confirmed: { total: number; by: string; note: string; at: string } | null
  returned_note: string | null
}

export interface PaymentBoard {
  /** Orders whose transfer has not arrived, cancelled ones included */
  waitingOrderIds(): Promise<string[]>
  of(orders: MoneyOrder[]): Promise<Map<string, BoardPayment>>
}

export function toBoardPayment(payment: Payment, state: PaymentState): BoardPayment {
  return {
    ...state,
    plan: payment.plan,
    code: payment.code,
    confirmed: payment.confirmed_at === null ? null : {
      total: Number(payment.confirmed_total ?? 0), by: payment.confirmed_by ?? "", note: payment.confirmed_note ?? "",
      at: new Date(payment.confirmed_at).toISOString(),
    },
    returned_note: payment.returned_note ?? null,
  }
}

export const paymentBoard = (scope: Scope): PaymentBoard => ({
  async waitingOrderIds() {
    const rows = await ledger(scope).listTransferPayments({ released_at: null }, { select: ["id", "order_id"], take: 100_000 })
    return rows.map((r) => r.order_id)
  },

  async of(orders) {
    const paid = orders.flatMap((order) => {
      const money = orderMoney(order)
      return money ? [{ id: order.id, money }] : []
    })
    const board = new Map<string, BoardPayment>()
    if (paid.length === 0) return board
    const payments = await Promise.all(paid.map(({ id, money }) => openPayment(scope, id, money)))
    const totals = await ledger(scope).bankTotals(payments.map((p) => p.id))
    paid.forEach(({ id, money }, i) => {
      const payment = payments[i]
      board.set(id, toBoardPayment(payment, paymentState(payment, totals.get(payment.id) ?? 0, money)))
    })
    return board
  },
})
