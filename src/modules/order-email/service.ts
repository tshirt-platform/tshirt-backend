import { InjectTransactionManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"
import type { Context, InferTypeOf } from "@medusajs/framework/types"
import OrderEmail from "./models/order-email"

export type OrderEmailRow = InferTypeOf<typeof OrderEmail>
export type Ending =
  | { state: "sent" }
  | { state: "skipped"; error: string }
  | { state: "failed"; error: string; uncertain?: boolean }
  | { state: "pending"; error: string; retryAt: Date }

/** Longer than any sending takes, with every time limit used up: whoever claimed this row is gone */
export const LOST_AFTER_MS = 10 * 60_000
export const LOST_MESSAGE = "Máy chủ dừng giữa lúc gửi nên không rõ mail đã đi chưa."

type Shared = Context<{ execute(sql: string, params?: unknown[]): Promise<unknown> }>
const CLAIM = `update order_email set state = 'sending', attempts = attempts + 1, claimed_at = now(), updated_at = now()
  where id = (
    select id from order_email where state = 'pending' and next_try_at <= now() and deleted_at is null
    order by next_try_at, id limit 1 for update skip locked
  ) returning *`

class OrderEmailService extends MedusaService({ OrderEmail }) {
  /** Writes down that an email is due. Only the first call for an order and kind does anything */
  @InjectTransactionManager()
  async note(orderId: string, kinds: string[], @MedusaContext() shared: Shared = {}): Promise<number> {
    let added = 0
    for (const kind of kinds) {
      const rows = (await this.db(shared).execute(
        `insert into order_email (id, key, order_id, kind, state, next_try_at) values (?, ?, ?, ?, 'pending', now())
         on conflict (key) where deleted_at is null do nothing returning id`,
        [`omail_${crypto.randomUUID().replaceAll("-", "")}`, `${orderId}:${kind}`, orderId, kind]
      )) as unknown[]
      added += rows.length
    }
    return added
  }

  /** Takes the next email that is due. Two servers asking at once never get the same one */
  @InjectTransactionManager()
  async claim(@MedusaContext() shared: Shared = {}): Promise<OrderEmailRow | null> {
    const [row] = (await this.db(shared).execute(CLAIM)) as OrderEmailRow[]
    return row ?? null
  }

  /** Ends a try. A row given up as lost in the meantime stays as it is */
  @InjectTransactionManager()
  async finish(id: string, end: Ending, @MedusaContext() shared: Shared = {}): Promise<boolean> {
    const rows = (await this.db(shared).execute(
      `update order_email set state = ?, error = ?, uncertain = ?, sent_at = case when ? then now() else sent_at end,
       next_try_at = coalesce(?::timestamptz, next_try_at), claimed_at = null, updated_at = now()
       where id = ? and state = 'sending' returning id`,
      [
        end.state, "error" in end ? end.error : null, "uncertain" in end && end.uncertain === true, end.state === "sent",
        "retryAt" in end ? end.retryAt : null, id,
      ]
    )) as unknown[]
    return rows.length > 0
  }

  /** Emails whose server went away while sending. They may have been delivered, so they are not sent by themselves */
  @InjectTransactionManager()
  async giveUpLost(now = Date.now(), @MedusaContext() shared: Shared = {}): Promise<number> {
    const rows = (await this.db(shared).execute(
      `update order_email set state = 'failed', uncertain = true, error = ?, claimed_at = null, updated_at = now()
       where state = 'sending' and claimed_at < ? and deleted_at is null returning id`,
      [LOST_MESSAGE, new Date(now - LOST_AFTER_MS)]
    )) as unknown[]
    return rows.length
  }

  /** An admin wants it sent (again). False while it is already waiting or on its way, so a double click sends one */
  @InjectTransactionManager()
  async again(id: string, @MedusaContext() shared: Shared = {}): Promise<boolean> {
    return (await this.requeue("id = ? and state in ('sent', 'failed', 'skipped')", [id], shared)) > 0
  }

  /** After a wrong password has been put right. Leaves out those that may have arrived */
  @InjectTransactionManager()
  async againFailed(since: Date, @MedusaContext() shared: Shared = {}): Promise<number> {
    return this.requeue("state = 'failed' and not uncertain and created_at >= ?", [since], shared)
  }

  private async requeue(where: string, params: unknown[], shared: Shared): Promise<number> {
    const rows = (await this.db(shared).execute(
      `update order_email set state = 'pending', attempts = 0, resends = resends + 1, next_try_at = now(), error = null,
       uncertain = false, updated_at = now() where deleted_at is null and ${where} returning id`, params
    )) as unknown[]
    return rows.length
  }

  private db(shared: Shared): { execute(sql: string, params?: unknown[]): Promise<unknown> } {
    if (!shared.transactionManager) throw new Error("No database connection in this context")
    return shared.transactionManager
  }
}

export default OrderEmailService
