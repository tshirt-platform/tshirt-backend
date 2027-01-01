import { isDesignKey } from "../design-storage/keys"
import type { StoredFile } from "../design-storage/storage"

export const DEFAULT_DAYS = 30
export const MIN_DAYS = 7
export const MAX_DAYS = 3650
/** A customer who saved a draft finds it again in the same browser. The server cannot see that, so it waits longer */
export const DRAFT_DAYS = 90
const DAY_MS = 24 * 3600_000

/** All files of one design, from one place or several */
export interface StoredDesign {
  id: string
  files: { key: string; place: number }[]
  bytes: number
  /** When the newest file was written. Null as soon as one of them does not say */
  newest: number | null
  /** Designs put in a cart have a picture for it. A saved draft has none */
  draft: boolean
}

/** Groups what lies in storage. Whatever is not exactly a design file is left out, and so never removed */
export class DesignList {
  readonly designs = new Map<string, StoredDesign>()

  add(place: number, { key, size, modified }: StoredFile): void {
    if (!isDesignKey(key)) return
    const id = key.split("/")[1]
    const time = modified?.getTime() ?? Number.NaN
    const design = this.designs.get(id) ?? { id, files: [], bytes: 0, newest: 0, draft: true }
    design.files.push({ key, place })
    design.bytes += size
    design.newest = design.newest === null || !Number.isFinite(time) ? null : Math.max(design.newest, time)
    if (key.endsWith(".jpg")) design.draft = false
    this.designs.set(id, design)
  }
}

/** Old enough to be looked at. Whether something still needs it is asked afterwards */
export function oldEnough(design: StoredDesign, days: number, now = Date.now()): boolean {
  const wait = design.draft ? Math.max(days, DRAFT_DAYS) : days
  return design.newest !== null && design.newest < now - Math.max(wait, MIN_DAYS) * DAY_MS
}

const WORDS = /[A-Za-z0-9-]{8,64}/g
const IDS = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi

/**
 * Takes out of `candidates` every design that `text` could mean. It reads plain text and not our own fields, so an
 * address in a place nobody thought of protects its design too
 */
export function keepMentioned(candidates: Set<string>, text: string): number {
  const plain = text.replace(/%2f/gi, "/")
  let found = 0
  for (const pattern of [WORDS, IDS]) for (const [word] of plain.matchAll(pattern)) if (candidates.delete(word)) found += 1
  return found
}
