import { pictureJobs, type Scope } from "./deps"
import { removePicture } from "./files"

/** A design keeps its own copy of a picture, so after this only someone coming back to choose again would miss it */
const KEEP_MS = 7 * 24 * 3600_000
const AT_ONCE = 200

/** Removes old pictures and what customers typed. A job whose pictures cannot be removed is tried again the next day */
export async function clearOldPictures(scope: Scope, warn: (message: string) => void, now = Date.now()): Promise<number> {
  const jobs = pictureJobs(scope)
  // The same place fails for every picture: once is enough to know
  const warnings = new Set<string>()
  let cleared = 0
  let after = ""
  for (;;) {
    const batch = await jobs.listStale(new Date(now - KEEP_MS), AT_ONCE, after)
    const done: string[] = []
    for (const job of batch) {
      try {
        for (const key of job.files ?? []) (await removePicture(key)).forEach((w) => warnings.add(w))
        done.push(job.id)
      } catch (e) {
        warnings.add(`could not remove pictures: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    if (done.length > 0) await jobs.forget(done)
    cleared += done.length
    if (batch.length < AT_ONCE) break
    after = batch[batch.length - 1].id
  }
  for (const w of warnings) warn(`AI pictures: ${w}`)
  return cleared
}
