import type { Job } from "../../modules/ai-picture/service"
import { getDesignStorage } from "../design-storage"
import { pictureJobs, type Scope } from "./deps"
import { newPictureKey, pictureProblem, removePicture, storePicture } from "./files"
import { PictureError, type Failure } from "./provider"
import type { Ready } from "./settings"

/** Services say up to two minutes for a picture. Must stay well under LOST_AFTER_MS */
const PATIENCE_MS = 150_000

interface Drawing {
  prompt: string
  count: number
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** For notes in the database only: writing those again is safe, asking the service again is not */
async function insist<T>(work: () => Promise<T>, pauses: number[]): Promise<T> {
  for (const pause of pauses) {
    try {
      return await work()
    } catch {
      await new Promise((done) => setTimeout(done, pause))
    }
  }
  return work()
}

/** Production without any storage: known before money is spent, and not only when the picture has nowhere to go */
async function checkStorage(): Promise<void> {
  let source: string
  try {
    source = (await getDesignStorage()).plan.source
  } catch (e) {
    throw new PictureError("storage", messageOf(e), 0)
  }
  if (source === "none") throw new PictureError("storage", "no file storage is set up", 0)
}

interface Tools {
  warn: (message: string) => void
  note: (files: string[]) => Promise<void>
}

/** Each picture on its own: one that came back broken or cannot be stored does not cost the customer the others */
async function keep(pictures: Buffer[], { warn, note }: Tools): Promise<{ files: string[]; failure: Failure }> {
  const usable = pictures.filter((bytes) => {
    const problem = pictureProblem(bytes)
    if (problem) warn(`a picture was not usable: ${problem}`)
    return problem === null
  })
  if (usable.length === 0) return { files: [], failure: "failed" }
  const keys = usable.map(newPictureKey)
  await note(keys)
  const stored = await Promise.all(usable.map(async (bytes, i) => {
    try {
      await storePicture(keys[i], bytes)
      return [keys[i]]
    } catch (e) {
      warn(`could not store a picture: ${messageOf(e)}`)
      return []
    }
  }))
  const files = stored.flat()
  // An upload can arrive and still report an error. With no picture at all the row keeps the names for the
  // clean-up; otherwise it only keeps the good ones. Not waited for: the customer is
  if (files.length > 0) {
    for (const key of keys.filter((k) => !files.includes(k))) {
      removePicture(key).catch((e: unknown) => warn(`${key} may have been left behind: ${messageOf(e)}`))
    }
  }
  return { files, failure: "storage" }
}

async function run(job: Job, { provider, quality, key }: Ready, { prompt, count }: Drawing, tools: Tools) {
  await checkStorage()
  const signal = AbortSignal.timeout(PATIENCE_MS)
  const drawn = await provider.draw(key, { prompt, count, quality, customer: job.visitor, signal })
  // Never more than was reserved: the limits were checked against that
  const charged = Math.min(count, Math.max(0, drawn.charged))
  const { files, failure } = await keep(drawn.pictures.slice(0, count), tools)
  return files.length > 0 ? { files, charged } : { failure, charged }
}

/**
 * Draws the pictures of a claimed job and writes down how it ended. Runs after the answer to the customer
 * was sent, so it never throws. The service is asked once: it may have charged for a try that failed.
 */
export async function drawPictures(
  scope: Scope, job: Job, ready: Ready, drawing: Drawing, pauses = [500, 2_000, 5_000]
): Promise<void> {
  const logger = scope.resolve("logger")
  const warn = (message: string) => logger.warn(`AI pictures: ${job.id}: ${message}`)
  const note = (files: string[]) => insist(() => pictureJobs(scope).noteFiles(job.id, files), pauses)
  try {
    const end = await run(job, ready, drawing, { warn, note }).catch((e: unknown) => {
      const known = e instanceof PictureError ? e : new PictureError("failed", messageOf(e))
      warn(`${known.failure}: ${known.message}`)
      return { failure: known.failure, charged: known.charged ?? drawing.count }
    })
    await insist(() => pictureJobs(scope).finish(job.id, end), pauses)
  } catch (e) {
    logger.error(`AI pictures: ${job.id}: could not write down the result: ${messageOf(e)}`)
  }
}
