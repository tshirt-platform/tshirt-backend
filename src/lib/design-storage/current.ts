import { container } from "@medusajs/framework"
import type ShopSettingsService from "../../modules/shop-settings/service"
import { parseSaved, planStorage, STORAGE_SETTING, type StorageSetting } from "./plan"
import { ShopStorage } from "./shop-storage"

/** How long a change made on another server instance can go unnoticed */
const MAX_AGE_MS = 10_000
/** A file that is nowhere to be found may be in a bucket this instance has not heard of yet */
const MISS_AGE_MS = 1_000

type Cached = { storage: ShopStorage; version: string; checkedAt: number }
let cached: Cached | null = null
let loading: Promise<ShopStorage> | null = null
/** Goes up when settings are saved here, so a read that began before does not put the old ones back */
let generation = 0

/**
 * The server's main container, not a request's: designs, the print package and the file module (whose
 * provider only sees a container of its own) all get here. Undefined while the server is still starting.
 */
function settingsService(): ShopSettingsService | undefined {
  return container.resolve<ShopSettingsService>("shopSettings", { allowUnregistered: true })
}

export async function readStorageSetting(
  service: Pick<ShopSettingsService, "describe" | "read">
): Promise<{ setting: StorageSetting; version: string } | null> {
  const row = await service.describe(STORAGE_SETTING)
  if (!row) return null
  const secrets = row.locked ? {} : ((await service.read(STORAGE_SETTING))?.secrets ?? {})
  return { setting: { saved: parseSaved(row.value), secrets, locked: row.locked }, version: `${row.updated_at}/${row.locked}` }
}

async function load(service: ShopSettingsService, startedIn: number): Promise<ShopStorage> {
  let found: Awaited<ReturnType<typeof readStorageSetting>>
  try {
    found = await readStorageSetting(service)
  } catch (e) {
    if (!cached) throw e
    // The database hiccuped: what worked ten seconds ago is the best guess
    console.error("[storage] could not read the settings, keeping the ones in use:", e)
    cached.checkedAt = Date.now()
    return cached.storage
  }
  const version = found?.version ?? "unset"
  // The same settings keep the same clients, with their open connections
  const storage = cached?.version === version ? cached.storage : new ShopStorage(planStorage(found?.setting ?? null))
  if (startedIn === generation) cached = { storage, version, checkedAt: Date.now() }
  return storage
}

/** The storage in use, at most `maxAgeMs` out of date. One small query every ten seconds, however many requests */
export async function getDesignStorage(maxAgeMs = MAX_AGE_MS): Promise<ShopStorage> {
  if (cached && Date.now() - cached.checkedAt < maxAgeMs) return cached.storage
  const service = settingsService()
  if (!service) return new ShopStorage(planStorage(null))
  if (!loading) {
    const mine = load(service, generation).finally(() => {
      if (loading === mine) loading = null
    })
    loading = mine
  }
  return loading
}

/** Call after saving, so this instance uses the new settings with the very next request */
export function forgetDesignStorage(): void {
  generation += 1
  cached = null
  loading = null
}

export async function readDesignFile(key: string): Promise<Buffer | null> {
  const storage = await getDesignStorage()
  const bytes = await storage.get(key)
  if (bytes) return bytes
  const newest = await getDesignStorage(MISS_AGE_MS)
  return newest === storage ? null : newest.get(key)
}

/** The key behind an address of ours, or null when this shop never stored files there */
export async function designKeyOf(url: string): Promise<string | null> {
  return (await getDesignStorage()).keyOf(url) ?? (await getDesignStorage(MISS_AGE_MS)).keyOf(url)
}
