import type { Transaction } from "../../modules/bank-transfer/service"
import { ledger, type Scope } from "./deps"

export type TransactionFilter = "open" | "matched" | "all"

export interface TransactionRow {
  id: string
  status: Transaction["status"]
  /** Came after an admin had confirmed the order by hand: is it the same money? */
  review: boolean
  direction: "in" | "out"
  amount: number
  bank: string
  account_number: string
  content: string
  reference: string
  happened_at: string
  order: { id: string; display_id: number } | null
  handled_by: string | null
}

export interface TransactionPage {
  transactions: TransactionRow[]
  count: number
  /** How many still need an admin */
  open: number
}

/** Income nobody has placed yet, and transfers that may repeat a confirmation made by hand */
const OPEN = { $or: [{ status: ["unmatched", "wrong_account"] }, { review: true }] }
const FILTERS: Record<TransactionFilter, object> = { open: OPEN, matched: { status: "matched" }, all: {} }

export async function listTransactions(
  scope: Scope, { filter, offset, limit }: { filter: TransactionFilter; offset: number; limit: number }
): Promise<TransactionPage> {
  const service = ledger(scope)
  const [[rows, count], [, open]] = await Promise.all([
    service.listAndCountBankTransactions(FILTERS[filter], { skip: offset, take: limit, order: { happened_at: "DESC" } }),
    service.listAndCountBankTransactions(OPEN, { take: 1 }),
  ])
  const ids = [...new Set(rows.flatMap((r) => r.order_id ?? []))]
  const { data } = ids.length === 0 ? { data: [] } : await scope.resolve("query").graph({
    entity: "order", fields: ["id", "display_id"], filters: { id: ids },
  })
  const orders = new Map(data.map((o) => [o.id, { id: o.id, display_id: Number(o.display_id) }]))
  return {
    count, open,
    transactions: rows.map((r) => ({
      id: r.id, status: r.status, review: r.review, direction: r.direction, amount: Number(r.amount), bank: r.bank,
      account_number: r.account_number, content: r.content || r.description, reference: r.reference,
      happened_at: new Date(r.happened_at).toISOString(), order: orders.get(r.order_id ?? "") ?? null, handled_by: r.handled_by,
    })),
  }
}
