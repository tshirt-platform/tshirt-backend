import type { Context } from "@medusajs/framework/types"

export type Shared = Context<{ execute(sql: string, params?: unknown[]): Promise<unknown> }>

/** Makes everyone who asks for the same name wait in turn, on every server, until the surrounding transaction ends */
export async function lockByName(shared: Shared, name: string): Promise<void> {
  if (!shared.transactionManager) throw new Error(`"${name}" can only change inside a transaction`)
  await shared.transactionManager.execute("select pg_advisory_xact_lock(hashtextextended(?, 0))", [name])
}
