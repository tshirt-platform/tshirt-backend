import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { trimSlash, type DesignStorage } from "./storage"

/** The directory Medusa serves under /static */
export const localRoot = (): string => path.join(process.cwd(), "static")

export const localAddress = (env: NodeJS.ProcessEnv = process.env): string =>
  `${trimSlash(env.BACKEND_PUBLIC_URL || "http://localhost:9000")}/static`

/** Development stand-in for a bucket: files go under Medusa's own /static directory */
export class LocalDesignStorage implements DesignStorage {
  private readonly root: string
  private readonly baseUrl: string

  constructor(root: string, publicBaseUrl: string) {
    this.root = path.resolve(root)
    this.baseUrl = trimSlash(publicBaseUrl)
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
    return `${this.baseUrl}/static/${key}`
  }

  async get(key: string): Promise<Buffer | null> {
    try {
      return await readFile(this.resolve(key))
    } catch (e) {
      if ((e as { code?: string }).code === "ENOENT") return null
      throw e
    }
  }
}
