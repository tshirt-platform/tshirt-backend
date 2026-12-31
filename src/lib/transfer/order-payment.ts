import { planOfProvider, type TransferPlan } from "./plans"

/** What has to be loaded of an order to know where its money stands */
export const ORDER_MONEY_FIELDS = [
  "id", "status", "total", "currency_code", "metadata",
  "payment_collections.id", "payment_collections.status", "payment_collections.amount",
  "payment_collections.payments.id", "payment_collections.payments.provider_id", "payment_collections.payments.amount",
  "payment_collections.payments.canceled_at", "payment_collections.payments.captures.id",
  "payment_collections.payments.captures.amount", "payment_collections.payments.captures.created_at",
  "payment_collections.payments.refunds.amount",
]

interface CaptureRow {
  id?: string
  amount?: number | null
  created_at?: string | Date | null
}

interface PaymentRow {
  id?: string
  provider_id?: string | null
  amount?: number | null
  canceled_at?: string | Date | null
  captures?: CaptureRow[] | null
  refunds?: { amount?: number | null }[] | null
}

interface CollectionRow {
  id?: string
  status?: string | null
  amount?: number | null
  payments?: PaymentRow[] | null
}

export interface MoneyOrder {
  id: string
  status?: string | null
  total?: number | null
  currency_code?: string | null
  metadata?: Record<string, unknown> | null
  payment_collections?: CollectionRow[] | null
}

export interface OrderMoney {
  plan: TransferPlan
  /** The deposit's share the customer agreed to at checkout, which the shop may have changed since */
  percent: number | null
  /** In whole dong, like everything worked out from it: nobody can transfer half a dong */
  total: number
  canceled: boolean
  /** Captured and given back over all of the order's payments: an edited order may have a second one */
  captured: number
  refunded: number
  /** What Medusa can still take on the transfer payments, unrounded */
  payments: { id: string; room: number }[]
  /** Medusa opens a new collection, without a payment, when an order is edited */
  open: { id: string; amount: number }[]
  captures: { id: string; amount: number; at: Date | null }[]
}

const sum = (rows: { amount?: number | null }[] | null | undefined) => (rows ?? []).reduce((n, r) => n + Number(r.amount ?? 0), 0)
const UNPAID_COLLECTION = ["not_paid", "awaiting"]

/** The hook that lets a cart become an order checked this against the setting, so it is not just what a browser says */
export function agreedPercent(metadata: Record<string, unknown> | null | undefined): number | null {
  const percent = metadata?.deposit_percent
  return typeof percent === "number" && Number.isInteger(percent) && percent >= 10 && percent <= 90 ? percent : null
}

/**
 * Null for an order that is not paid by transfer. An order whose prints were all cancelled will never be made,
 * so its money goes back as if the order itself had been cancelled.
 */
export function orderMoney(order: MoneyOrder, printsCancelled = false): OrderMoney | null {
  const collections = order.payment_collections ?? []
  const payments = collections.flatMap((c) => c.payments ?? [])
  const transfers = payments.filter((p) => planOfProvider(p.provider_id) !== null)
  const live = transfers.filter((p) => !p.canceled_at)
  const plan = planOfProvider((live[0] ?? transfers[0])?.provider_id)
  if (!plan) return null
  return {
    plan,
    percent: plan === "deposit" ? agreedPercent(order.metadata) : null,
    total: Math.round(Number(order.total ?? 0)),
    canceled: order.status === "canceled" || printsCancelled,
    captured: Math.round(payments.reduce((n, p) => n + sum(p.captures), 0)),
    refunded: Math.round(payments.reduce((n, p) => n + sum(p.refunds), 0)),
    payments: live.map((p) => ({ id: p.id ?? "", room: Number(p.amount ?? 0) - sum(p.captures) })).filter((p) => p.room > 0),
    open: collections
      .filter((c) => UNPAID_COLLECTION.includes(c.status ?? "") && (c.payments ?? []).every((p) => p.canceled_at) && Number(c.amount ?? 0) > 0)
      .map((c) => ({ id: c.id ?? "", amount: Number(c.amount) })),
    captures: payments.flatMap((p) => p.captures ?? []).map((c) => ({
      id: c.id ?? "", amount: Number(c.amount ?? 0), at: c.created_at ? new Date(c.created_at) : null,
    })),
  }
}
