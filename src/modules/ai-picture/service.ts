import { InjectManager, InjectTransactionManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"
import type { Context, InferTypeOf } from "@medusajs/framework/types"
import AiPictureJob from "./models/ai-picture-job"

/** One queue for everything that spends pictures, across every running server */
const CLAIM_LOCK = 7_340_188_202
/** Longer than any request to a service is waited for: a job this old lost its server */
export const LOST_AFTER_MS = 5 * 60_000
const HOUR_MS = 3600_000

type Shared = Context<{ execute(sql: string, params?: unknown[]): Promise<unknown> }>
export type Job = Omit<InferTypeOf<typeof AiPictureJob>, "files"> & { files: string[] | null }

export interface Claim {
  request_key: string
  visitor: string
  address: string
  prompt: string
  provider: string
  quality: string
  count: number
}

export interface Limits {
  /** Pictures a day for the whole shop */
  shopDaily: number
  /** Requests a day for one customer */
  customerDaily: number
  /** Pictures a day from one network address */
  addressDaily: number
  /** Requests an hour from one network address */
  addressHourly: number
  /** Requests being drawn at the same time, for the whole shop */
  atOnce: number
  dayStart: Date
}

export interface Usage {
  provider: string
  quality: string
  pictures: number
}

export type Refusal = "still_running" | "busy" | "shop_limit" | "customer_limit" | "network_limit" | "address_limit"
export type Claimed = { job: Job; fresh: boolean } | { refusal: Refusal }

const COUNTS = `select
  coalesce(sum(charged) filter (where created_at >= ?), 0) as shop,
  count(*) filter (where visitor = ? and charged > 0 and created_at >= ?) as customer,
  count(*) filter (where address = ? and created_at >= ?) as address,
  coalesce(sum(charged) filter (where address = ? and created_at >= ?), 0) as network,
  count(*) filter (where status = 'running' and created_at >= ?) as running,
  count(*) filter (where status = 'running' and visitor = ? and created_at >= ?) as own
  from ai_picture_job where created_at >= ? and deleted_at is null`

class AiPictureService extends MedusaService({ AiPictureJob }) {
  /** Reserves pictures before any money is spent. Everything is counted and written under one lock */
  @InjectTransactionManager()
  async claim(claim: Claim, limits: Limits, @MedusaContext() shared: Shared = {}): Promise<Claimed> {
    const db = this.manager(shared)
    await db.execute("select pg_advisory_xact_lock(?)", [CLAIM_LOCK])
    const [known] = await this.listAiPictureJobs({ request_key: claim.request_key }, { take: 1 }, shared)
    if (known) return { job: known as unknown as Job, fresh: false }

    const now = Date.now()
    const [hourAgo, lost, day] = [new Date(now - HOUR_MS), new Date(now - LOST_AFTER_MS), limits.dayStart]
    const since = new Date(Math.min(hourAgo.getTime(), day.getTime()))
    const [row] = (await db.execute(COUNTS, [
      day, claim.visitor, day, claim.address, hourAgo, claim.address, day, lost, claim.visitor, lost, since,
    ])) as Record<"shop" | "customer" | "address" | "network" | "running" | "own", string>[]
    if (Number(row.own) > 0) return { refusal: "still_running" }
    if (Number(row.customer) >= limits.customerDaily) return { refusal: "customer_limit" }
    if (Number(row.address) >= limits.addressHourly) return { refusal: "address_limit" }
    if (Number(row.network) + claim.count > limits.addressDaily) return { refusal: "network_limit" }
    if (Number(row.shop) + claim.count > limits.shopDaily) return { refusal: "shop_limit" }
    if (Number(row.running) >= limits.atOnce) return { refusal: "busy" }

    const { count, ...rest } = claim
    const job = await this.createAiPictureJobs({ ...rest, status: "running", charged: count }, shared)
    return { job: job as unknown as Job, fresh: true }
  }

  /** Notes where pictures are about to be stored, so that the clean-up finds them even after a crash */
  @InjectTransactionManager()
  async noteFiles(id: string, files: string[], @MedusaContext() shared: Shared = {}): Promise<void> {
    await this.manager(shared).execute(
      "update ai_picture_job set files = ?::jsonb, updated_at = now() where id = ? and status = 'running'", [JSON.stringify(files), id]
    )
  }

  /** Ends a job that is still running; one that was given up in the meantime stays as it is */
  @InjectTransactionManager()
  async finish(
    id: string,
    end: { files: string[]; charged: number } | { failure: string; charged: number },
    @MedusaContext() shared: Shared = {}
  ): Promise<boolean> {
    const files = "files" in end ? JSON.stringify(end.files) : null
    const rows = (await this.manager(shared).execute(
      `update ai_picture_job set status = ?, failure = ?, files = coalesce(?::jsonb, files), charged = ?, updated_at = now()
       where id = ? and status = 'running' returning id`,
      [files ? "done" : "failed", "failure" in end ? end.failure : null, files, end.charged, id]
    )) as unknown[]
    return rows.length > 0
  }

  async find(id: string): Promise<Job | null> {
    const [job] = await this.listAiPictureJobs({ id }, { take: 1 })
    return (job as unknown as Job | undefined) ?? null
  }

  /** Pictures that counted since then, per service and quality because those have different prices */
  @InjectManager()
  async usageSince(from: Date, @MedusaContext() shared: Shared = {}): Promise<Usage[]> {
    const rows = (await this.manager(shared).execute(
      `select provider, quality, sum(charged) as pictures from ai_picture_job
       where created_at >= ? and charged > 0 and deleted_at is null group by provider, quality`, [from]
    )) as { provider: string; quality: string; pictures: string }[]
    return rows.map((r) => ({ ...r, pictures: Number(r.pictures) }))
  }

  /** Jobs that still hold what a person typed or a picture they asked for, in the order of their ids */
  async listStale(before: Date, take: number, afterId = ""): Promise<Job[]> {
    const filter = { created_at: { $lt: before }, visitor: { $ne: "" }, id: { $gt: afterId } }
    const rows = await this.listAiPictureJobs(filter, { take, order: { id: "ASC" } })
    return rows as unknown as Job[]
  }

  /** Keeps the row for the counts and nothing about the person */
  async forget(ids: string[]): Promise<void> {
    await this.updateAiPictureJobs(ids.map((id) => ({ id, prompt: "", visitor: "", address: "", files: null })))
  }

  private manager(shared: Shared): { execute(sql: string, params?: unknown[]): Promise<unknown> } {
    const manager = shared.transactionManager ?? shared.manager
    if (!manager) throw new Error("No database connection in this context")
    return manager
  }
}

export default AiPictureService
