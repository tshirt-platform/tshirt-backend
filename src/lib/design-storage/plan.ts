import { z } from "zod"
import { localAddress } from "./local"
import { bucketAddress, type S3Settings } from "./storage"

export const STORAGE_SETTING = "storage"
export const PROVIDERS = ["r2", "s3"] as const
export type Provider = (typeof PROVIDERS)[number]

const savedSchema = z.object({
  /** Null once the shop has gone back to the environment's settings */
  bucket: z
    .object({
      provider: z.enum(PROVIDERS),
      endpoint: z.string().nullable(),
      name: z.string(),
      region: z.string(),
      public_url: z.string().nullable(),
      /** What the connection test found to work */
      path_style: z.boolean().default(true),
    })
    .nullable(),
  /** False when it was saved although the connection test failed */
  checked: z.boolean(),
  /** Where files were stored before. Orders keep these addresses, so they are never forgotten */
  previous: z.array(z.object({ kind: z.enum(["bucket", "disk"]), address: z.string() })),
})
export type SavedStorage = z.infer<typeof savedSchema>
export type SavedBucket = NonNullable<SavedStorage["bucket"]>
export type FormerPlace = SavedStorage["previous"][number]

/** The "storage" group of shop-settings as it is read back */
export interface StorageSetting {
  saved: SavedStorage
  secrets: Record<string, string>
  /** The keys are there but can no longer be decrypted */
  locked: boolean
}

export const parseSaved = (value: unknown): SavedStorage => savedSchema.parse(value)

export const savedToS3 = (bucket: SavedBucket, secrets: Record<string, string>): S3Settings => ({
  bucket: bucket.name,
  region: bucket.region,
  endpoint: bucket.endpoint ?? undefined,
  publicUrl: bucket.public_url ?? undefined,
  pathStyle: bucket.endpoint !== null && bucket.path_style,
  accessKeyId: secrets.access_key_id,
  secretAccessKey: secrets.secret_access_key,
})

export function envBucket(env: NodeJS.ProcessEnv): S3Settings | null {
  if (!env.S3_BUCKET_NAME) return null
  return {
    bucket: env.S3_BUCKET_NAME,
    region: env.AWS_REGION || "auto",
    endpoint: env.S3_ENDPOINT || undefined,
    accessKeyId: env.AWS_ACCESS_KEY_ID || undefined,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY || undefined,
    publicUrl: env.S3_PUBLIC_URL || undefined,
    pathStyle: env.S3_FORCE_PATH_STYLE === "true",
  }
}

export type StorageSource = "admin" | "environment" | "local" | "none"

export interface StoragePlan {
  /** Where new files go. "none" is production without any storage */
  source: StorageSource
  bucket: S3Settings | null
  /** The environment's bucket when the admin's is in use: files from before the change are still in it */
  olderBucket: S3Settings | null
  former: FormerPlace[]
  /** Public addresses of the buckets above that were seen to work: a way in when their keys are refused */
  working: string[]
  locked: boolean
}

/** What the shop saved wins, then the environment, then local disk outside production */
export function planStorage(setting: StorageSetting | null, env: NodeJS.ProcessEnv = process.env): StoragePlan {
  const saved = setting?.saved.bucket ?? null
  const locked = setting?.locked ?? false
  const former = [...(setting?.saved.previous ?? [])]
  const fromEnv = envBucket(env)

  if (setting && saved && !locked) {
    // Half an environment is no reason to give up the bucket that works
    const usable = fromEnv && (!fromEnv.endpoint || fromEnv.publicUrl) ? fromEnv : null
    const bucket = savedToS3(saved, setting.secrets)
    const working = [...(setting.saved.checked ? [bucket] : []), ...(usable ? [usable] : [])].map(bucketAddress)
    return { source: "admin", bucket, olderBucket: usable, former, working, locked }
  }

  // Without its keys the saved bucket cannot be written to, but its files are still public
  if (saved && setting?.saved.checked) former.push({ kind: "bucket", address: bucketAddress(savedToS3(saved, {})) })
  const source = fromEnv ? "environment" : env.NODE_ENV === "production" ? "none" : "local"
  return { source, bucket: fromEnv, olderBucket: null, former, working: fromEnv ? [bucketAddress(fromEnv)] : [], locked }
}

/**
 * The places to remember when new files start going somewhere else. The admin's bucket only counts when it was
 * seen to work: this server reads from the addresses it remembers, and a mistyped one may belong to anybody
 */
export function placesBefore(setting: StorageSetting | null, env: NodeJS.ProcessEnv = process.env): FormerPlace[] {
  const plan = planStorage(setting, env)
  const places = [...plan.former]
  if (plan.bucket && (plan.source !== "admin" || setting?.saved.checked)) places.push({ kind: "bucket", address: bucketAddress(plan.bucket) })
  if (plan.olderBucket) places.push({ kind: "bucket", address: bucketAddress(plan.olderBucket) })
  if (plan.source === "local") places.push({ kind: "disk", address: localAddress(env) })
  return places.filter((p, i) => places.findIndex((q) => q.kind === p.kind && q.address === p.address) === i)
}
