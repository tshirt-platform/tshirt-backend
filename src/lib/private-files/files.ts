import { randomBytes } from "node:crypto"
import type { Readable } from "node:stream"
import { getDesignStorage, openStoredFile } from "../design-storage"
import { decryptStream, type PrivateMeta } from "./cipher"

const PREFIX = "private/"
export const LIFETIME_MS = 24 * 60 * 60 * 1000

/** Medusa's local and S3 providers each add a part of their own to the name they are given */
const KEY_PATTERN = /^private\/(?:\d{13}-)?(\d{13})-([0-9a-f]{32})(?:-[0-9A-Z]{26})?\.bin$/

/** The time says when the file may go; the rest cannot be guessed and tells nothing about the content */
export function newPrivateName(now = Date.now()): { id: string; filename: string } {
  const id = randomBytes(16).toString("hex")
  return { id, filename: `${PREFIX}${now}-${id}.bin` }
}

export const isPrivateKey = (key: string): boolean => KEY_PATTERN.test(key)

export function isExpired(key: string, now = Date.now()): boolean {
  const made = KEY_PATTERN.exec(key)?.[1]
  return made !== undefined && now - Number(made) > LIFETIME_MS
}

/** On the admin's own address, where the admin's login applies */
export const privateFileUrl = (key: string): string => `/admin/private-files/${key.slice(PREFIX.length)}`
export const privateKeyOf = (name: string): string => `${PREFIX}${name}`

/** Null when the file is gone */
export async function openPrivateFile(key: string): Promise<{ meta: PrivateMeta; content: Readable } | null> {
  const id = KEY_PATTERN.exec(key)?.[2]
  if (!id) return null
  const sealed = await openStoredFile(key)
  return sealed && decryptStream(sealed, id)
}

/** Removes exports and import files older than a day from every place this server has keys for */
export async function sweepPrivateFiles(warn: (message: string) => void, now = Date.now()): Promise<number> {
  const { stores } = await getDesignStorage(0)
  let removed = 0
  for (const store of stores) {
    try {
      for (const key of (await store.list(PREFIX)).filter((k) => isExpired(k, now))) {
        await store.remove(key)
        removed += 1
      }
    } catch (e) {
      warn(`Old exports in ${store.address} were not cleared: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return removed
}
