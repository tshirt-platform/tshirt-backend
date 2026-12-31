import type { Payment } from "../../modules/bank-transfer/service"
import { ledger, loadSettings, type Scope } from "./deps"
import { moneyOf, receivedOf, type Money } from "./money"
import { ORDER_MONEY_FIELDS, orderMoney, type MoneyOrder, type OrderMoney } from "./order-payment"
import { dueOf } from "./plans"
import { printsCancelled } from "./prints"

export async function findOrder<T extends MoneyOrder>(scope: Scope, id: string, fields: string[] = []): Promise<T | null> {
  const { data } = await scope.resolve("query").graph({
    entity: "order", fields: [...ORDER_MONEY_FIELDS, ...fields], filters: { id },
  })
  return (data[0] as unknown as T | undefined) ?? null
}

/**
 * The order's payment record, made when it is missing: the event that normally makes it is lost when the
 * server restarts at the wrong moment. Amounts come from the order as it is now, never from a browser.
 */
export async function openPayment(scope: Scope, orderId: string, money: OrderMoney): Promise<Payment> {
  const service = ledger(scope)
  const [existing] = await service.listTransferPayments({ order_id: orderId }, { take: 1 })
  if (existing) {
    if (existing.released_at || money.canceled || Number(existing.total) === money.total) return existing
    return checkPayment(scope, existing, money)
  }
  const { settings } = await loadSettings(scope)
  const percent = money.plan === "deposit" ? (money.percent ?? settings.percent) : null
  return service.open({
    order_id: orderId, plan: money.plan, percent, total: money.total,
    due: dueOf(money.plan, money.total, percent ?? 100), prefix: settings.code_prefix,
  })
}

/** Brings the amounts up to date with the order and opens printing when enough is there */
export const checkPayment = (scope: Scope, payment: Payment, money: OrderMoney): Promise<Payment> =>
  ledger(scope).check(payment.id, {
    total: money.total, due: dueOf(money.plan, money.total, payment.percent ?? 100), captured: money.captured, refunded: money.refunded,
  })

export interface PaymentState extends Money {
  due: number
  received: number
  returned: number
}

export function paymentState(payment: Payment, bankTotal: number, money: OrderMoney): PaymentState {
  const confirmed = payment.confirmed_total === null ? null : Number(payment.confirmed_total)
  const received = receivedOf(bankTotal, confirmed, money.captured)
  const [due, returned] = [Number(payment.due), Number(payment.returned_total)]
  const { total, captured, refunded, canceled } = money
  // Capturing by hand in Medusa's own order page counts as an admin saying the money is there
  const released = payment.released_at !== null || received - Math.max(refunded, returned) >= due
  return { due, received, returned, ...moneyOf({ due, released, received, returned, total, captured, refunded, canceled }) }
}

export interface OpenedPayment {
  payment: Payment
  money: OrderMoney
  state: PaymentState
}

/** Null for an order that does not exist or is not paid by transfer */
export async function loadPayment(scope: Scope, orderId: string): Promise<OpenedPayment | null> {
  const order = await findOrder(scope, orderId)
  if (!order || !orderMoney(order)) return null
  const money = orderMoney(order, (await printsCancelled(scope, [orderId])).has(orderId)) as OrderMoney
  const payment = await openPayment(scope, orderId, money)
  const totals = await ledger(scope).bankTotals([payment.id])
  return { payment, money, state: paymentState(payment, totals.get(payment.id) ?? 0, money) }
}
