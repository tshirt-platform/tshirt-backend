import type { FileTypes, Logger } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import fileLocal from "@medusajs/medusa/file-local"
import fileS3 from "@medusajs/medusa/file-s3"
import { bucketAddress, localAddress, localRoot, s3ClientOptions, type S3Settings, type StoragePlan } from "../../lib/design-storage"

const NO_STORAGE = "Chưa có nơi lưu file. Hãy vào Cài đặt > Lưu trữ file để nối kho lưu trữ, rồi tải lại"

export type Uploader = Pick<FileTypes.IFileProvider, "upload" | "getUploadStream">
export interface UploadTarget {
  photos: Uploader
  /** For encrypted files, which no cache should keep */
  sealed: Uploader
}

function s3(logger: Logger, settings: S3Settings, idleMs: number | undefined, prefix: string, cacheControl: string): Uploader {
  const [S3] = fileS3.services
  return new S3(
    { logger },
    {
      file_url: bucketAddress(settings),
      access_key_id: settings.accessKeyId,
      secret_access_key: settings.secretAccessKey,
      authentication_method: settings.accessKeyId ? "access-key" : "s3-iam-role",
      region: settings.region,
      bucket: settings.bucket,
      endpoint: settings.endpoint,
      prefix,
      cache_control: cacheControl,
      // The bucket as a whole is public; R2 has no access rules per file and Amazon turns them off by default
      acl: false,
      additional_client_config: s3ClientOptions(settings, idleMs),
    }
  )
}

/** Medusa's own S3 and local providers do the writing, set up for the storage in use */
export function uploadTarget(plan: StoragePlan, logger: Logger, idleMs?: number): UploadTarget {
  if (plan.bucket) {
    return {
      photos: s3(logger, plan.bucket, idleMs, "uploads/", "public, max-age=31536000"),
      sealed: s3(logger, plan.bucket, idleMs, "", "private, no-store"),
    }
  }
  if (plan.source === "none") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, NO_STORAGE)
  const [Local] = fileLocal.services
  const disk: Uploader = new Local({ logger }, { upload_dir: localRoot(), private_upload_dir: localRoot(), backend_url: localAddress() })
  return { photos: disk, sealed: disk }
}
