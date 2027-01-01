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
/**
 * An email waits for the earlier ones of its order that go to the same reader. One that an admin asked for does
 * not. Both are the oldest first
 */
const CLAIM = `update order_email set state = 'sending', attempts = attempts + 1, claimed_at = now(), updated_at = now()
  where id = (
    select id from order_email e where state = 'pending' and next_try_at <= now() and deleted_at is null
      and (by_hand or not exists (
        select 1 from order_email b where b.order_id = e.order_id and b.state in ('pending', 'sending') and b.deleted_at is null
          and b.event_at < e.event_at and not b.by_hand and (b.kind = 'new_order') = (e.kind = 'new_order')
      ))
    order by event_at, id limit 1 for update skip locked
  ) returning *`

class OrderEmailService extends MedusaService({ OrderEmail }) {
  /** Writes down that an email is due. Only the first call for an order and kind does anything */
  @InjectTransactionManager()
  async note(orderId: string, events: { kind: string; at: Date }[], @MedusaContext() shared: Shared = {}): Promise<number> {
    let added = 0
    for (const { kind, at } of events) {
      const rows = (await this.db(shared).execute(
        `insert into order_email (id, key, order_id, kind, event_at, state, next_try_at) values (?, ?, ?, ?, ?, 'pending', now())
         on conflict (key) where deleted_at is null do nothing returning id`,
        [`omail_${crypto.randomUUID().replaceAll("-", "")}`, `${orderId}:${kind}`, orderId, kind, at]
      )) as unknown[]
      added += rows.length
    }
    if (added > 0) {
      // What still waits to be tried again goes first, so it is asked for now and does not hold up the news
      await this.db(shared).execute(
        "update order_email set next_try_at = now(), updated_at = now() where order_id = ? and state = 'pending' and next_try_at > now()", [orderId]
      )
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
    return (await this.requeue("id = ? and state in ('sent', 'failed', 'skipped')", [id], true, shared)) > 0
  }

  /**
   * After a wrong password has been put right. Leaves out those that may have arrived. Nobody looked at each of
   * them, so they are only sent when they are still true, like the first time
   */
  @InjectTransactionManager()
  async againFailed(since: Date, @MedusaContext() shared: Shared = {}): Promise<number> {
    return this.requeue("state = 'failed' and not uncertain and created_at >= ?", [since], false, shared)
  }

  private async requeue(where: string, params: unknown[], byHand: boolean, shared: Shared): Promise<number> {
    const rows = (await this.db(shared).execute(
      `update order_email set state = 'pending', attempts = 0, resends = resends + 1, by_hand = ?, next_try_at = now(), error = null,
       uncertain = false, updated_at = now() where deleted_at is null and ${where} returning id`, [byHand, ...params]
    )) as unknown[]
    return rows.length
  }

  private db(shared: Shared): { execute(sql: string, params?: unknown[]): Promise<unknown> } {
    if (!shared.transactionManager) throw new Error("No database connection in this context")
    return shared.transactionManager
  }
}

export default OrderEmailService
