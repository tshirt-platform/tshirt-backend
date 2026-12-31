export interface MoneyInput {
  /** What had to arrive before printing */
  due: number
  /** The money is there, or an admin vouched for it */
  released: boolean
  /** The largest of what the bank reported, what an admin confirmed and what Medusa has captured */
  received: number
  /** What the shop says it has already sent back by hand */
  returned: number
  /** The order as Medusa has it now */
  total: number
  captured: number
  refunded: number
  canceled: boolean
}

export interface Money {
  /** Printing waits for a transfer */
  waiting: boolean
  /** Still to be transferred before printing starts */
  missing: number
  /** What the courier collects once the transfer is there */
  on_delivery: number
  /** Money the shop holds that is not its own. Nothing sends it back by itself */
  to_return: number
}

export function moneyOf(m: MoneyInput): Money {
  // A refund in Medusa only writes a record of what is then sent back by hand: the same money, counted once
  const net = m.received - Math.max(m.refunded, m.returned)
  const waiting = !m.canceled && !m.released
  // Capturing follows a moment after the money, so what is about to be captured counts as held
  const booked = Math.max(m.captured, Math.min(m.received, m.total)) - m.refunded
  // An edit or a return may have made the order cheaper than what was captured for it
  const held = m.canceled ? 0 : Math.min(booked, m.total)
  return {
    waiting,
    missing: waiting ? Math.max(0, m.due - net) : 0,
    on_delivery: m.canceled ? 0 : Math.max(0, m.total - Math.max(net, waiting ? m.due : 0)),
    to_return: Math.max(0, m.received - held - m.returned),
  }
}

/**
 * An admin who confirms by hand states the total received so far. The same money may still be reported by
 * the bank afterwards, so the larger of the two counts and never their sum.
 */
export const receivedOf = (byBank: number, confirmed: number | null, captured = 0): number =>
  Math.max(byBank, confirmed ?? 0, captured)
