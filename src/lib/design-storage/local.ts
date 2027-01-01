import { mkdir, open, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import type { Readable } from "node:stream"
import { trimSlash, type FileStore, type StoredFile } from "./storage"

/** The directory Medusa serves under /static */
export const localRoot = (): string => path.join(process.cwd(), "static")

export const localAddress = (env: NodeJS.ProcessEnv = process.env): string =>
  `${trimSlash(env.BACKEND_PUBLIC_URL || "http://localhost:9000")}/static`

const isMissing = (e: unknown) => ["ENOENT", "ENOTDIR"].includes((e as { code?: string }).code ?? "")

async function orNull<T>(run: () => Promise<T>): Promise<T | null> {
  try {
    return await run()
  } catch (e) {
    if (isMissing(e)) return null
    throw e
  }
}

/** Development stand-in for a bucket: files go under Medusa's own /static directory */
export class LocalDesignStorage implements FileStore {
  readonly address: string
  private readonly root: string

  constructor(root: string, address: string) {
    this.root = path.resolve(root)
    this.address = trimSlash(address)
  }

  private resolve(key: string): string {
    const target = path.resolve(this.root, key)
    if (!target.startsWith(this.root + path.sep)) throw new Error("Storage key escapes the storage root")
    return target
  }

  async put(key: string, body: Buffer): Promise<string> {
    const target = this.resolve(key)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, body)
    return `${this.address}/${key}`
  }

  async get(key: string): Promise<Buffer | null> {
    const target = this.resolve(key)
    return orNull(() => readFile(target))
  }

  async open(key: string): Promise<Readable | null> {
    const target = this.resolve(key)
    // Opened first, so a missing file is an answer and not an error in the middle of a stream
    return orNull(async () => (await open(target)).createReadStream())
  }

  async has(key: string): Promise<boolean> {
    const target = this.resolve(key)
    return (await orNull(() => stat(target)))?.isFile() ?? false
  }

  async remove(key: string): Promise<void> {
    await rm(this.resolve(key), { force: true })
  }

  /** The files directly in one folder, which is all that is asked for */
  async list(prefix: string): Promise<string[]> {
    const folder = this.resolve(prefix)
    const found = (await orNull(() => readdir(folder, { withFileTypes: true }))) ?? []
    return found.filter((f) => f.isFile()).map((f) => `${trimSlash(prefix)}/${f.name}`)
  }

  async *browse(prefix: string): AsyncGenerator<StoredFile> {
    const folder = trimSlash(prefix)
    for (const entry of (await orNull(() => readdir(this.resolve(folder), { withFileTypes: true }))) ?? []) {
      const key = `${folder}/${entry.name}`
      if (entry.isDirectory()) yield* this.browse(key)
      const found = entry.isFile() ? await orNull(() => stat(this.resolve(key))) : null
      if (found) yield { key, size: found.size, modified: found.mtime }
    }
  }
}
