import type { MedusaContainer } from "@medusajs/framework/types"
import { getDesignStorage } from "../design-storage"
import type { FileStore } from "../design-storage"
import { DesignList, oldEnough, type StoredDesign } from "./plan"
import { hasOrderedDesigns, keepReferenced } from "./references"
import { hasOwnAddress, lastResult, ownAddress, readCleanup, saveResult, type CleanupResult } from "./settings"

/** Why nothing may be removed, in words for the admin */
export class CleanupRefused extends Error {}

export interface Found {
  /** Everything in storage that is a design */
  total: number
  unused: StoredDesign[]
}

/**
 * Designs nothing refers to any more. Files are listed first and references read afterwards, so what is ordered in
 * between is seen. Any place that cannot be listed or read ends the search with an error and nothing is removed.
 */
export async function findUnused(container: MedusaContainer, stores: FileStore[], days: number, now = Date.now()): Promise<Found> {
  const list = new DesignList()
  for (const [place, store] of stores.entries()) {
    for await (const file of store.browse("designs/")) list.add(place, file)
  }
  const old = [...list.designs.values()].filter((d) => oldEnough(d, days, now))
  const candidates = new Set(old.map((d) => d.id))
  if (candidates.size === 0) return { total: list.designs.size, unused: [] }

  const referenced = await keepReferenced(container, candidates)
  // A full bucket of which the database knows nothing belongs to somebody else
  if (referenced === 0 && !(await hasOrderedDesigns(container))) {
    throw new CleanupRefused("Cửa hàng chưa có đơn nào có thiết kế, nên không chắc các file trong kho là của cửa hàng này. Chưa xóa gì.")
  }
  return { total: list.designs.size, unused: old.filter((d) => candidates.has(d.id)) }
}

export const countOf = (designs: StoredDesign[]) => ({
  designs: designs.length,
  files: designs.reduce((n, d) => n + d.files.length, 0),
  bytes: designs.reduce((n, d) => n + d.bytes, 0),
})

/** A limit on what one night can take away, should all the rules above ever be wrong together */
export const MOST_AT_ONCE = 5000
const GIVE_UP_AFTER = 20

async function removeAll(designs: StoredDesign[], stores: FileStore[], warn: (message: string) => void) {
  const gone: StoredDesign[] = []
  let failed = 0
  for (const design of designs) {
    if (failed >= GIVE_UP_AFTER) break
    try {
      for (const { key, place } of design.files) await stores[place].remove(key)
      gone.push(design)
    } catch (e) {
      failed += 1
      warn(`Design ${design.id} could not be removed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return { ...countOf(gone), failed }
}

const LOCK = "select pg_try_advisory_xact_lock(hashtextextended('design-cleanup', 0)) as mine"
const ONCE_IN_MS = 12 * 3600_000

/** The nightly run. Only one server does it, and only the one it was switched on at */
export async function runCleanup(container: MedusaContainer): Promise<CleanupResult | null> {
  const { enabled, days, address } = await readCleanup(container)
  const logger = container.resolve("logger")
  if (!enabled) return null
  if (!hasOwnAddress()) {
    logger.warn("Clean-up of designs needs BACKEND_PUBLIC_URL, this server's own public address. Nothing is removed")
    return null
  }
  if (address !== ownAddress()) {
    logger.warn(`Clean-up of designs was switched on at ${address}, not here (${ownAddress()}). Nothing is removed`)
    return null
  }
  return container.resolve("__pg_connection__").transaction(async (trx) => {
    const { rows } = (await trx.raw(LOCK)) as { rows: { mine: boolean }[] }
    const last = rows[0].mine ? await lastResult(container) : null
    if (!rows[0].mine || (last && Date.now() - Date.parse(last.at) < ONCE_IN_MS)) return null

    const result: CleanupResult = { at: new Date().toISOString(), designs: 0, files: 0, bytes: 0, failed: 0, problem: null }
    try {
      const { stores } = await getDesignStorage(0)
      const { unused } = await findUnused(container, stores, days)
      Object.assign(result, await removeAll(unused.slice(0, MOST_AT_ONCE), stores, (m) => logger.warn(m)))
      if (result.failed > 0) result.problem = `${result.failed} thiết kế chưa xóa được. Hãy kiểm tra quyền xóa của khoá truy cập kho.`
    } catch (e) {
      logger.error(`Clean-up of designs removed nothing: ${e instanceof Error ? e.message : String(e)}`)
      result.problem = e instanceof CleanupRefused ? e.message : "Không đọc được hết kho hoặc đơn hàng nên chưa xóa gì."
    }
    await saveResult(container, result)
    return result
  })
}
