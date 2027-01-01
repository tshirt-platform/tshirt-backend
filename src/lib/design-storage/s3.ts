import type { Socket } from "node:net"
import { Readable } from "node:stream"
import {
  DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client,
} from "@aws-sdk/client-s3"
import { bucketAddress, type FileStore, type S3Settings, type StoredFile } from "./storage"

/** How long a bucket may stay silent. Not a limit on the whole transfer: 80 MB over a slow line takes minutes */
export const IDLE_TIMEOUT_MS = 30_000

/** Also used by the file module, so product photos and designs talk to the bucket in the same way */
export function s3ClientOptions(settings: S3Settings, idleMs = IDLE_TIMEOUT_MS) {
  return {
    // Newer SDKs sign a CRC32 checksum into uploads by default, which R2 and other S3 clones reject
    requestChecksumCalculation: "WHEN_REQUIRED",
    forcePathStyle: settings.pathStyle ?? false,
    maxAttempts: 2,
    // The SDK's requestTimeout only prints a warning; the socket's timeout ends the request
    requestHandler: { connectionTimeout: 5_000, socketTimeout: idleMs },
  } as const
}

/**
 * Ends a body that stalls. The socket's own timeout cannot tell a silent bucket from a slow reader, and
 * whoever reads the stream may take its time, so here only the waiting for the bucket counts
 */
async function* watched(body: Readable & { socket?: Socket }, idleMs: number): AsyncGenerator<Buffer> {
  body.socket?.setTimeout(0)
  const chunks = body[Symbol.asyncIterator]()
  try {
    while (true) {
      const stop = () => body.destroy(Object.assign(new Error(`The bucket sent nothing for ${idleMs} ms`), { name: "TimeoutError" }))
      const timer = setTimeout(stop, idleMs)
      const next: IteratorResult<Buffer> = await chunks.next().finally(() => clearTimeout(timer))
      if (next.done) return
      yield next.value
    }
  } finally {
    body.destroy()
  }
}

const isMissing = (e: unknown) => {
  const { name, $metadata } = e as { name?: string; $metadata?: { httpStatusCode?: number } }
  return name === "NoSuchKey" || name === "NotFound" || ($metadata?.httpStatusCode === 404 && name !== "NoSuchBucket")
}

export class S3DesignStorage implements FileStore {
  readonly address: string
  private readonly client: S3Client

  constructor(private readonly settings: S3Settings, client?: S3Client, private readonly idleMs = IDLE_TIMEOUT_MS) {
    if (settings.endpoint && !settings.publicUrl) {
      throw new Error("S3_PUBLIC_URL is required when S3_ENDPOINT is set")
    }
    this.address = bucketAddress(settings)
    this.client =
      client ??
      new S3Client({
        region: settings.region,
        endpoint: settings.endpoint,
        ...s3ClientOptions(settings, idleMs),
        credentials:
          settings.accessKeyId && settings.secretAccessKey
            ? { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey }
            : undefined,
      })
  }

  async put(key: string, body: Buffer, contentType: string): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.settings.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      })
    )
    return `${this.address}/${key}`
  }

  async open(key: string): Promise<Readable | null> {
    try {
      const out = await this.client.send(new GetObjectCommand({ Bucket: this.settings.bucket, Key: key }))
      return out.Body ? Readable.from(watched(out.Body as Readable, this.idleMs), { objectMode: false }) : null
    } catch (e) {
      if (isMissing(e)) return null
      throw e
    }
  }

  async get(key: string): Promise<Buffer | null> {
    const body = await this.open(key)
    return body && Buffer.concat(await body.toArray())
  }

  async has(key: string): Promise<boolean> {
    try {
      await this.client.send(new HeadObjectCommand({ Bucket: this.settings.bucket, Key: key }))
      return true
    } catch (e) {
      if (isMissing(e)) return false
      throw e
    }
  }

  async remove(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.settings.bucket, Key: key }))
  }

  async list(prefix: string): Promise<string[]> {
    const keys: string[] = []
    for await (const { key } of this.browse(prefix)) keys.push(key)
    return keys
  }

  async *browse(prefix: string): AsyncGenerator<StoredFile> {
    let ContinuationToken: string | undefined
    do {
      const page = await this.client.send(
        new ListObjectsV2Command({ Bucket: this.settings.bucket, Prefix: prefix, ContinuationToken })
      )
      for (const { Key, Size, LastModified } of page.Contents ?? []) {
        if (Key) yield { key: Key, size: Size ?? 0, modified: LastModified ?? null }
      }
      ContinuationToken = page.NextContinuationToken
    } while (ContinuationToken)
  }
}
