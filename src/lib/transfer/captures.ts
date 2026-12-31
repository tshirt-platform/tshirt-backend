import type { OrderMoney } from "./order-payment"

export interface CapturePlan {
  /** Captures on payments that exist, then on collections that still need one */
  payments: { id: string; amount: number }[]
  open: { id: string; amount: number }[]
  /** Received, but Medusa has no place for it */
  left: number
}

/**
 * What to capture so that Medusa shows the money received: never more than the order costs, since the rest is
 * to be given back. Medusa may keep fractions of a dong; the last capture takes the whole amount then, so that
 * an order paid in full does not stay open for half a dong.
 */
export function planCaptures(money: OrderMoney, received: number): CapturePlan {
  let left = Math.max(0, Math.min(received, money.total + money.refunded) - money.captured)
  const take = (places: { id: string; room: number }[]) =>
    places.flatMap(({ id, room }) => {
      const amount = Math.round(room) <= left ? room : left
      if (amount <= 0) return []
      left = Math.max(0, left - Math.round(amount))
      return [{ id, amount }]
    })
  const payments = take(money.payments)
  const open = take(money.open.map((c) => ({ id: c.id, room: c.amount })))
  return { payments, open, left }
}
