import { randomUUID } from "node:crypto"
import { getDesignStorage, readDesignFile } from "../design-storage"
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

export async function storePicture(bytes: Buffer): Promise<string> {
  const key = `ai-pictures/${randomUUID()}.png`
  await (await getDesignStorage()).put(key, bytes, "image/png")
  return key
}

export const readPicture = async (key: string): Promise<Buffer | null> => (KEY.test(key) ? readDesignFile(key) : null)

/** From every place this server has keys for; the bucket may have changed since */
export async function removePicture(key: string): Promise<void> {
  if (!KEY.test(key)) return
  const { stores } = await getDesignStorage()
  await Promise.all(stores.map((store) => store.remove(key)))
}
