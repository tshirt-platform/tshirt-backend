import { download, DownloadError } from "../download"
import { isDesignKey } from "./keys"
import { LocalDesignStorage, localAddress, localRoot } from "./local"
import type { StoragePlan } from "./plan"
import { S3DesignStorage, bucketAddress, trimSlash, type DesignStorage, type S3Settings } from "./storage"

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

/** Reads a file through the address customers use; needs no keys, so it also works for a bucket used before */
async function readPublic(address: string, key: string): Promise<Buffer | null> {
  try {
    return Buffer.from(await download(`${address}/${key}`, PUBLIC_TIMEOUT_MS))
  } catch (e) {
    if (e instanceof DownloadError && e.status >= 400 && e.status < 500) return null
    throw e
  }
}

/** A shop that saved a wrong key can still print its orders: the files are public */
async function readBucket(storage: DesignStorage, address: string, key: string): Promise<Buffer | null> {
  try {
    return await storage.get(key)
  } catch (e) {
    const bytes = await readPublic(address, key).catch(() => null)
    if (bytes) return bytes
    throw e
  }
}

/** Writes to the storage in use and reads from every place the shop has ever stored files in */
export class ShopStorage implements DesignStorage {
  private readonly target: DesignStorage | null
  private readonly readers: ((key: string) => Promise<Buffer | null>)[] = []
  private readonly addresses: string[] = []

  constructor(readonly plan: StoragePlan) {
    const disk = new LocalDesignStorage(localRoot(), localAddress().replace(/\/static$/, ""))
    const current = plan.bucket && this.addBucket(plan.bucket)
    if (plan.olderBucket) this.addBucket(plan.olderBucket)
    this.target = current ?? (plan.source === "local" ? disk : null)

    this.addresses.push(localAddress())
    this.readers.push((key) => disk.get(key))
    for (const { kind, address } of plan.former) {
      if (this.addresses.includes(address)) continue
      this.addresses.push(address)
      // Files on disk are read from the disk: this server does not call itself
      if (kind === "bucket") this.readers.push((key) => readPublic(address, key))
    }
  }

  private addBucket(settings: S3Settings): DesignStorage {
    const storage = new S3DesignStorage(settings)
    const address = bucketAddress(settings)
    this.addresses.push(address)
    this.readers.push((key) => readBucket(storage, address, key))
    return storage
  }

  async put(key: string, body: Buffer, contentType: string): Promise<string> {
    if (!this.target) throw new StorageNotConfiguredError(this.plan.locked)
    return this.target.put(key, body, contentType)
  }

  /** The first place that has the file. A place that fails only matters when no other one has it */
  async get(key: string): Promise<Buffer | null> {
    const failures: unknown[] = []
    for (const read of this.readers) {
      try {
        const bytes = await read(key)
        if (bytes) return bytes
      } catch (e) {
        failures.push(e)
      }
    }
    if (failures.length > 0) throw failures[0]
    return null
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
    for (const address of this.addresses) {
      const base = trimSlash(new URL(address).href)
      if (!plain.startsWith(`${base}/`)) continue
      const key = plain.slice(base.length + 1)
      if (isDesignKey(key)) return key
    }
    return null
  }
}
