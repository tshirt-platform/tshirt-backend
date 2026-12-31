import { planOfProvider, type TransferPlan } from "./plans"

/** What has to be loaded of an order to know where its money stands */
export const ORDER_MONEY_FIELDS = [
  "id", "status", "total", "currency_code",
  "payment_collections.payments.id", "payment_collections.payments.provider_id", "payment_collections.payments.amount",
  "payment_collections.payments.canceled_at", "payment_collections.payments.captures.amount",
  "payment_collections.payments.refunds.amount",
]

interface PaymentRow {
  id?: string
  provider_id?: string | null
  amount?: number | null
  canceled_at?: string | Date | null
  captures?: { amount?: number | null }[] | null
  refunds?: { amount?: number | null }[] | null
}

export interface MoneyOrder {
  id: string
  status?: string | null
  total?: number | null
  payment_collections?: { payments?: PaymentRow[] | null }[] | null
}

export interface OrderMoney {
  plan: TransferPlan
  total: number
  canceled: boolean
  /** Captured and given back over all of the order's payments: an edited order may have a second one */
  captured: number
  refunded: number
  payment: { id: string; amount: number; captured: number; canceled: boolean }
}

const sum = (rows: { amount?: number | null }[] | null | undefined) => (rows ?? []).reduce((n, r) => n + Number(r.amount ?? 0), 0)

/** Null for an order that is not paid by transfer */
export function orderMoney(order: MoneyOrder): OrderMoney | null {
  const payments = (order.payment_collections ?? []).flatMap((c) => c.payments ?? [])
  const transfer = payments.find((p) => planOfProvider(p.provider_id) !== null)
  const plan = planOfProvider(transfer?.provider_id)
  if (!transfer || !plan) return null
  return {
    plan,
    total: Number(order.total ?? 0),
    canceled: order.status === "canceled",
    captured: payments.reduce((n, p) => n + sum(p.captures), 0),
    refunded: payments.reduce((n, p) => n + sum(p.refunds), 0),
    payment: {
      id: transfer.id ?? "",
      amount: Number(transfer.amount ?? 0),
      captured: sum(transfer.captures),
      canceled: Boolean(transfer.canceled_at),
    },
  }
}
