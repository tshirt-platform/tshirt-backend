import { findOrder, loadPayment } from "./payment"
import { loadSettings, type Scope } from "./deps"
import { memoOf } from "./code"
import type { TransferPlan } from "./plans"
import { qrUrl } from "./settings"

/** What the payment page shows. No name, address or email: the order's long random id is all that opens it */
export interface TransferPage {
  order_id: string
  display_id: number
  plan: TransferPlan
  status: "waiting" | "partial" | "paid" | "canceled"
  total: number
  due: number
  received: number
  missing: number
  on_delivery: number
  /** Sent too much, or for an order that was cancelled */
  to_return: number
  /** Null when nothing has to be sent, or the shop's account is not filled in */
  transfer: { bank: string; account: string; holder: string; memo: string; amount: number; qr_url: string } | null
}

export async function loadTransferPage(scope: Scope, orderId: string): Promise<TransferPage | null> {
  const [order, found] = await Promise.all([
    findOrder<{ id: string; display_id: number }>(scope, orderId, ["display_id"]), loadPayment(scope, orderId),
  ])
  if (!order || !found) return null
  const { payment, money, state } = found

  const status = money.canceled ? "canceled" : !state.waiting ? "paid" : state.received > 0 ? "partial" : "waiting"
  const { settings } = await loadSettings(scope)
  const memo = memoOf(payment.code, settings.memo_words)
  const payable = state.waiting && state.missing > 0 && settings.bank !== "" && settings.account_number !== ""
  return {
    order_id: order.id, display_id: order.display_id, plan: money.plan, status, total: money.total,
    due: state.due, received: state.received, missing: state.missing, on_delivery: state.on_delivery, to_return: state.to_return,
    transfer: payable
      ? {
          bank: settings.bank, account: settings.virtual_account || settings.account_number, holder: settings.account_holder,
          memo, amount: state.missing, qr_url: qrUrl(settings, state.missing, memo),
        }
      : null,
  }
}
