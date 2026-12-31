import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"

export interface DesignStorage {
  /** Stores the bytes under the key and returns the URL they can be fetched from */
  put(key: string, body: Buffer, contentType: string): Promise<string>
  /** The stored bytes, or null when there is nothing under the key */
  get(key: string): Promise<Buffer | null>
}

export interface S3Settings {
  bucket: string
  region: string
  endpoint?: string
  accessKeyId?: string
  secretAccessKey?: string
  /** Where the bucket is served from; required with a custom endpoint such as Cloudflare R2 */
  publicUrl?: string
}

/** The address files of a bucket start with, without a slash at the end */
export function bucketAddress(settings: S3Settings): string {
  return trimSlash(settings.publicUrl ?? `https://${settings.bucket}.s3.${settings.region}.amazonaws.com`)
}

export const trimSlash = (s: string): string => s.replace(/\/+$/, "")

/** Also used by the file module, so product photos and designs talk to the bucket in the same way */
export const S3_CLIENT_OPTIONS = {
  // Newer SDKs sign a CRC32 checksum into uploads by default, which R2 and other S3 clones reject
  requestChecksumCalculation: "WHEN_REQUIRED",
  // A wrong address must fail, not keep a customer waiting
  requestHandler: { connectionTimeout: 5_000, requestTimeout: 60_000 },
} as const

export class S3DesignStorage implements DesignStorage {
  private readonly client: S3Client
  private readonly baseUrl: string

  constructor(private readonly settings: S3Settings, client?: S3Client) {
    if (settings.endpoint && !settings.publicUrl) {
      throw new Error("S3_PUBLIC_URL is required when S3_ENDPOINT is set")
    }
    this.baseUrl = bucketAddress(settings)
    this.client =
      client ??
      new S3Client({
        region: settings.region,
        endpoint: settings.endpoint,
        // R2 takes both ways of naming the bucket, most other S3 clones only this one
        forcePathStyle: Boolean(settings.endpoint),
        ...S3_CLIENT_OPTIONS,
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
    return `${this.baseUrl}/${key}`
  }

  async get(key: string): Promise<Buffer | null> {
    try {
      const out = await this.client.send(new GetObjectCommand({ Bucket: this.settings.bucket, Key: key }))
      return out.Body ? Buffer.from(await out.Body.transformToByteArray()) : null
    } catch (e) {
      if ((e as { name?: string }).name === "NoSuchKey") return null
      throw e
    }
  }
}
