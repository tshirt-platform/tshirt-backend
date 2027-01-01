import { pictureJobs, type Scope } from "./deps"
import { removePicture } from "./files"

/** A design keeps its own copy of a picture, so after this only someone coming back to choose again would miss it */
const KEEP_MS = 7 * 24 * 3600_000
const AT_ONCE = 200

/** Removes old pictures and what customers typed. A picture that cannot be removed is tried again the next day */
export async function clearOldPictures(scope: Scope, warn: (message: string) => void, now = Date.now()): Promise<number> {
  const jobs = pictureJobs(scope)
  let cleared = 0
  for (;;) {
    const batch = await jobs.listStale(new Date(now - KEEP_MS), AT_ONCE)
    const done: string[] = []
    for (const job of batch) {
      try {
        for (const key of job.files ?? []) await removePicture(key)
        done.push(job.id)
      } catch (e) {
        warn(`AI pictures: could not remove the files of ${job.id}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    if (done.length > 0) await jobs.forget(done)
    cleared += done.length
    // Anything that failed would come back first in the next batch
    if (batch.length < AT_ONCE || done.length < batch.length) return cleared
  }
}
