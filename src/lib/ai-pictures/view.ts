import { LOST_AFTER_MS, type Job } from "../../modules/ai-picture/service"
import { FAILURES, isFailure } from "./messages"

export interface PictureJobView {
  id: string
  status: "running" | "done" | "failed"
  /** How many pictures there are at /store/ai-pictures/:id/0, /1 and so on */
  pictures: number
  /** What went wrong, in the customer's words */
  message: string | null
  /** The same for the store, which has its own text for it */
  code: string | null
}

/** A job whose server went away would otherwise be waited for forever */
export function viewJob(job: Job, now = Date.now()): PictureJobView {
  const lost = job.status === "running" && now - new Date(job.created_at).getTime() > LOST_AFTER_MS
  const status = lost ? "failed" : job.status
  const problem = status === "failed" ? FAILURES[isFailure(job.failure) ? job.failure : "lost"] : null
  return { id: job.id, status, pictures: status === "done" ? (job.files?.length ?? 0) : 0, message: problem?.message ?? null, code: problem?.code ?? null }
}
