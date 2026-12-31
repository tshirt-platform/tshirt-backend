import { MedusaError } from "@medusajs/framework/utils"
import type { Context } from "@medusajs/framework/types"

/** One queue for everything that changes who paid what, across every running server */
const LEDGER_LOCK = 7_340_188_201

export type Shared = Context<{ execute(sql: string, params?: unknown[]): Promise<unknown> }>

/** Held until the surrounding database transaction ends */
export async function lockLedger(shared: Shared): Promise<void> {
  if (!shared.transactionManager) throw new Error("The transfer ledger can only change inside a transaction")
  await shared.transactionManager.execute("select pg_advisory_xact_lock(?)", [LEDGER_LOCK])
}

export const numberOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v))
export const refused = (message: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, message)
