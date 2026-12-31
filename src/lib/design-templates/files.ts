import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { getDesignStorage } from "../design-storage"
import { IMAGE_CONTENT_TYPE, type ImageType } from "./image"

/** Pictures of the templates the shop starts with. They come with the code, so they need no bucket */
const STARTER = /^starter\/([a-z0-9-]+\.webp)$/
const UPLOADED = /^design-templates\/[0-9a-f-]{36}\.(png|webp|jpg)$/

/** Only our own uploads: a key from a request must not reach a customer's design in the same bucket */
export const isUploadKey = (key: string): boolean => UPLOADED.test(key)

/** Stores a checked picture under a new name, so an address never changes what it shows */
export async function storePicture(bytes: Buffer, type: ImageType): Promise<string> {
  const key = `design-templates/${randomUUID()}.${type}`
  await (await getDesignStorage()).put(key, bytes, IMAGE_CONTENT_TYPE[type])
  return key
}

export async function readPicture(key: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  const starter = STARTER.exec(key)
  if (starter) {
    // `pnpm build` copies assets/ next to the compiled server, which also starts in its own folder
    const bytes = await readFile(path.join(process.cwd(), "assets", "design-templates", starter[1])).catch(() => null)
    return bytes && { bytes, contentType: IMAGE_CONTENT_TYPE.webp }
  }
  const type = UPLOADED.exec(key)?.[1] as ImageType | undefined
  if (!type) return null
  const bytes = await (await getDesignStorage()).get(key)
  return bytes && { bytes, contentType: IMAGE_CONTENT_TYPE[type] }
}

/** Goes into a picture's address and changes with the picture */
export const versionOf = (key: string): string => key.replace(/^.*\/|\.\w+$/g, "").slice(0, 8)
