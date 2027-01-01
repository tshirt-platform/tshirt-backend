import { randomUUID } from "node:crypto"
import { getDesignStorage, readDesignFile, StorageNotConfiguredError } from "../design-storage"
import { readImage } from "../design-templates/image"

const KEY = /^ai-pictures\/[0-9a-f-]{36}\.png$/
const MAX_BYTES = 25 * 1024 * 1024
const [MIN_SIDE, MAX_SIDE] = [512, 4096]
/** The colour types of a PNG that carry transparency in every pixel */
const WITH_ALPHA = [4, 6]

/** Why bytes from a service cannot go on a shirt, or null. They are trusted no more than a customer's upload */
export function pictureProblem(bytes: Buffer): string | null {
  if (bytes.length > MAX_BYTES) return `too large: ${bytes.length} bytes`
  const info = readImage(bytes)
  if (info?.type !== "png") return "not a PNG"
  const { width, height } = info
  if (Math.min(width, height) < MIN_SIDE || Math.max(width, height) > MAX_SIDE) return `${width} x ${height} pixels`
  if (!WITH_ALPHA.includes(bytes[25])) return "no transparency"
  return bytes.subarray(-8, -4).toString("latin1") === "IEND" ? null : "cut off"
}

export const newPictureKey = (): string => `ai-pictures/${randomUUID()}.png`

export async function storePicture(key: string, bytes: Buffer): Promise<void> {
  await (await getDesignStorage()).put(key, bytes, "image/png")
}

export const readPicture = async (key: string): Promise<Buffer | null> => (KEY.test(key) ? readDesignFile(key) : null)

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e))

/**
 * From every place this server has keys for, since the bucket may have changed. Throws when the one in use
 * fails or its keys cannot be read. A former one may be closed for good, so that only comes back as a warning
 */
export async function removePicture(key: string): Promise<string[]> {
  if (!KEY.test(key)) return []
  const { stores, plan } = await getDesignStorage()
  // The bucket chosen in the admin is then not among the stores, and the picture is most likely in it
  if (plan.locked) throw new StorageNotConfiguredError(true)
  const results = await Promise.allSettled(stores.map(async (store) => store.remove(key)))
  const failed = results.flatMap((r, i) => (r.status === "rejected" ? [{ i, error: r.reason as unknown }] : []))
  if (failed[0]?.i === 0) throw failed[0].error
  return failed.map(({ i, error }) => `old pictures stay in ${stores[i].address}: ${reason(error)}`)
}
