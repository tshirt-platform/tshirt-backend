import type { Readable } from "node:stream"
import { download, DownloadError } from "../download"
import { isDesignKey, type Kind } from "./keys"
import { LocalDesignStorage, localAddress, localRoot } from "./local"
import type { StoragePlan } from "./plan"
import { S3DesignStorage } from "./s3"
import { cleanAddress, type FileStore } from "./storage"
import { checkDesignFile } from "./validate"

export class StorageNotConfiguredError extends Error {
  constructor(locked: boolean) {
    super(
      locked
        ? "The storage keys saved in the admin cannot be read any more (SETTINGS_ENCRYPTION_KEY or JWT_SECRET changed). Enter them again under Settings > Lưu trữ file"
        : "No file storage: choose a bucket in the admin under Settings > Lưu trữ file, or set S3_BUCKET_NAME"
    )
  }
}

const PUBLIC_TIMEOUT_MS = 15_000
/** Buckets that are closed or gone say 401 or 403. Anything else, such as 429, says nothing about the file */
const MISSING = [401, 403, 404, 410]

/** Reads a design through the address customers use, which needs no keys. Someone else may answer there by now */
async function readPublic(address: string, key: string): Promise<Buffer | null> {
  let bytes: Buffer
  try {
    bytes = Buffer.from(await download(`${address}/${key}`, PUBLIC_TIMEOUT_MS))
  } catch (e) {
    if (e instanceof DownloadError && MISSING.includes(e.status)) return null
    throw e
  }
  const problem = checkDesignFile(key.slice(key.lastIndexOf(".") + 1) as Kind, bytes)
  if (problem) console.warn(`[storage] ${address}/${key} is not used: ${problem}`)
  return problem ? null : bytes
}

/** The first answer that is not null. A place that fails only matters when no other one has the file */
async function firstOf<P, T>(places: P[], ask: (place: P) => Promise<T | null>): Promise<T | null> {
  const failures: unknown[] = []
  for (const place of places) {
    try {
      const answer = await ask(place)
      if (answer) return answer
    } catch (e) {
      failures.push(e)
    }
  }
  if (failures.length > 0) throw failures[0]
  return null
}

/** Writes to the storage in use and reads from every place the shop has ever stored files in */
export class ShopStorage {
  /** The places this server can manage, the one in use first */
  readonly stores: FileStore[] = []
  private readonly target: FileStore | null
  /** Read without keys: buckets used before, and those in use when their keys are refused */
  private readonly formerAddresses: string[]
  private readonly workingAddresses: string[]
  private readonly addresses: string[]

  constructor(readonly plan: StoragePlan) {
    const disk = new LocalDesignStorage(localRoot(), localAddress())
    const current = plan.bucket && new S3DesignStorage(plan.bucket)
    if (current) this.stores.push(current)
    if (plan.olderBucket) this.stores.push(new S3DesignStorage(plan.olderBucket))
    this.stores.push(disk)
    this.target = current ?? (plan.source === "local" ? disk : null)

    const usable = (list: string[]) => {
      const clean = list.map((address) => {
        const base = cleanAddress(address)
        if (!base) console.warn(`[storage] "${address}" is no absolute http(s) address and is ignored`)
        return base
      })
      return [...new Set(clean.filter((a): a is string => a !== null))]
    }
    // Files on disk are read from the disk: this server does not call itself
    this.workingAddresses = usable(plan.working)
    this.formerAddresses = usable(plan.former.filter((p) => p.kind === "bucket").map((p) => p.address))
    this.addresses = usable([...this.stores.map((s) => s.address), ...plan.former.map((p) => p.address)])
  }

  async put(key: string, body: Buffer, contentType: string): Promise<string> {
    if (!this.target) throw new StorageNotConfiguredError(this.plan.locked)
    return this.target.put(key, body, contentType)
  }

  /** A design file, from wherever it is */
  async get(key: string): Promise<Buffer | null> {
    let failure: { error: unknown } | null = null
    try {
      const bytes = await firstOf(this.stores, (store) => store.get(key))
      if (bytes) return bytes
    } catch (error) {
      failure = { error }
    }
    // A shop that saved a wrong key can still print its orders: designs are public
    const addresses = failure ? [...this.workingAddresses, ...this.formerAddresses] : this.formerAddresses
    const bytes = await firstOf([...new Set(addresses)], (address) => readPublic(address, key))
    if (!bytes && failure) throw failure.error
    return bytes
  }

  /** Any file of the shop, from the places this server has keys for */
  async open(key: string): Promise<Readable | null> {
    return firstOf(this.stores, (store) => store.open(key))
  }

  async addressOf(key: string): Promise<string | null> {
    const store = await firstOf(this.stores, async (s) => ((await s.has(key)) ? s : null))
    return store && `${store.address}/${key.split("/").map(encodeURIComponent).join("/")}`
  }

  /** The key of a design file stored by this shop, now or before; null for any other address */
  keyOf(url: string): string | null {
    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      return null
    }
    if (parsed.username || parsed.password) return null
    const plain = parsed.origin + parsed.pathname
    for (const base of this.addresses) {
      if (!plain.startsWith(`${base}/`)) continue
      const key = plain.slice(base.length + 1)
      if (isDesignKey(key)) return key
    }
    return null
  }
}
