import type { Job } from "../../modules/ai-picture/service"
import { getDesignStorage } from "../design-storage"
import { pictureJobs, type Scope } from "./deps"
import { pictureProblem, storePicture } from "./files"
import { PictureError, type Failure } from "./provider"
import type { Ready } from "./settings"

/** Services say up to two minutes for a picture. Must stay well under LOST_AFTER_MS */
const PATIENCE_MS = 150_000

interface Drawing {
  prompt: string
  count: number
}

/** Each picture on its own: one that came back broken or cannot be stored does not cost the customer the others */
async function keep(pictures: Buffer[], warn: (message: string) => void): Promise<{ files: string[]; failure: Failure }> {
  const files: string[] = []
  let failure: Failure = "failed"
  for (const bytes of pictures) {
    const problem = pictureProblem(bytes)
    if (problem) {
      warn(`a picture was not usable: ${problem}`)
      continue
    }
    try {
      files.push(await storePicture(bytes))
    } catch (e) {
      failure = "storage"
      warn(`could not store a picture: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return { files, failure }
}

async function run(job: Job, { provider, quality, key }: Ready, { prompt, count }: Drawing, warn: (message: string) => void) {
  try {
    await getDesignStorage()
  } catch (e) {
    throw new PictureError("storage", e instanceof Error ? e.message : String(e), 0)
  }
  const signal = AbortSignal.timeout(PATIENCE_MS)
  const drawn = await provider.draw(key, { prompt, count, quality, customer: job.visitor, signal })
  // Never more than was reserved: the limits were checked against that
  const charged = Math.min(count, Math.max(0, drawn.charged))
  const { files, failure } = await keep(drawn.pictures.slice(0, count), warn)
  return files.length > 0 ? { files, charged } : { failure, charged }
}

/**
 * Draws the pictures of a claimed job and writes down how it ended. Runs after the answer to the customer
 * was sent, so it never throws. Nothing is tried twice: the service may have charged for the first time.
 */
export async function drawPictures(scope: Scope, job: Job, ready: Ready, drawing: Drawing): Promise<void> {
  const logger = scope.resolve("logger")
  const warn = (message: string) => logger.warn(`AI pictures: ${job.id}: ${message}`)
  try {
    const end = await run(job, ready, drawing, warn).catch((e: unknown) => {
      const known = e instanceof PictureError ? e : new PictureError("failed", e instanceof Error ? e.message : String(e))
      warn(`${known.failure}: ${known.message}`)
      return { failure: known.failure, charged: known.charged ?? drawing.count }
    })
    await pictureJobs(scope).finish(job.id, end)
  } catch (e) {
    logger.error(`AI pictures: ${job.id}: could not write down the result: ${e instanceof Error ? e.message : String(e)}`)
  }
}
