import type { Readable } from "node:stream"

export interface StoredFile {
  key: string
  size: number
  /** Null when the place does not say */
  modified: Date | null
}

/** One place files are kept in and that this server can manage: a bucket it has keys for, or its own disk */
export interface FileStore {
  /** The address its files are served under, without a slash at the end */
  readonly address: string
  /** Stores the bytes under the key and returns the URL they can be fetched from */
  put(key: string, body: Buffer, contentType: string): Promise<string>
  /** The stored bytes, or null when there is nothing under the key */
  get(key: string): Promise<Buffer | null>
  /** Like `get`, for a file that may be large */
  open(key: string): Promise<Readable | null>
  has(key: string): Promise<boolean>
  /** Removing what is not there is fine */
  remove(key: string): Promise<void>
  list(prefix: string): Promise<string[]>
  /** Every file under the prefix, in folders too, one after the other: there may be very many */
  browse(prefix: string): AsyncIterable<StoredFile>
}

export interface S3Settings {
  bucket: string
  region: string
  endpoint?: string
  accessKeyId?: string
  secretAccessKey?: string
  /** Where the bucket is served from; required with a custom endpoint such as Cloudflare R2 */
  publicUrl?: string
  /** The bucket's name behind the host (host/bucket) instead of in front of it (bucket.host) */
  pathStyle?: boolean
}

export const trimSlash = (s: string): string => s.replace(/\/+$/, "")

/** An address in the form URLs are compared in; null when it is not an absolute http(s) address */
export function cleanAddress(address: string): string | null {
  try {
    const url = new URL(address)
    return url.protocol === "https:" || url.protocol === "http:" ? trimSlash(url.origin + url.pathname) : null
  } catch {
    return null
  }
}

/** The address files of a bucket start with, without a slash at the end */
export function bucketAddress(settings: S3Settings): string {
  return trimSlash(settings.publicUrl ?? `https://${settings.bucket}.s3.${settings.region}.amazonaws.com`)
}
