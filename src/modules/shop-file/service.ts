import type { Readable, Writable } from "node:stream"
import type { FileTypes, Logger } from "@medusajs/framework/types"
import { AbstractFileProviderService, MedusaError } from "@medusajs/framework/utils"
import fileLocal from "@medusajs/medusa/file-local"
import fileS3 from "@medusajs/medusa/file-s3"
import {
  bucketAddress, getDesignStorage, localAddress, localRoot, S3_CLIENT_OPTIONS, type S3Settings, type StoragePlan,
} from "../../lib/design-storage"
import { explainS3Error } from "../../lib/storage-settings/problems"

type UploadStream = { writeStream: Writable; promise: Promise<FileTypes.ProviderFileResultDTO>; url: string; fileKey: string }

const NO_STORAGE = "Chưa có nơi lưu file. Hãy vào Cài đặt > Lưu trữ file để nối kho lưu trữ, rồi tải lại ảnh"

/**
 * "Áo thun đẹp.png" becomes "Ao-thun-dep.png". File names of an upload arrive with their UTF-8 bytes read as
 * Latin-1, which would otherwise end up in every photo's address
 */
export function plainName(filename: string): string {
  const bytes = Buffer.from(filename, "latin1")
  const decoded = bytes.toString("latin1") === filename ? bytes.toString("utf8") : filename
  const name = decoded.includes("\uFFFD") ? filename : decoded
  const ascii = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
  // A name without a single Latin letter still needs something in front of its extension
  return ascii.replace(/[^A-Za-z0-9._/-]+/g, "-").replace(/^-+(?=[^.])/, "").replace(/(^|\/)-*(?=\.[^/]*$|$)/, "$1file")
}

/**
 * Product photos and exports go where the shop's settings say, the same bucket as the designs.
 * Medusa's own S3 and local providers do the work; this one picks between them on every call.
 */
export default class ShopFileProvider extends AbstractFileProviderService {
  static identifier = "shop-file"
  private readonly logger: Logger
  private made: { plan: StoragePlan; provider: FileTypes.IFileProvider } | null = null

  constructor({ logger }: { logger: Logger }) {
    super()
    this.logger = logger
  }

  private build(plan: StoragePlan): FileTypes.IFileProvider {
    if (plan.bucket) return this.s3(plan.bucket)
    if (plan.source === "none") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, NO_STORAGE)
    const [Local] = fileLocal.services
    return new Local({ logger: this.logger }, { upload_dir: localRoot(), private_upload_dir: localRoot(), backend_url: localAddress() })
  }

  private s3(settings: S3Settings): FileTypes.IFileProvider {
    const [S3] = fileS3.services
    return new S3(
      { logger: this.logger },
      {
        file_url: bucketAddress(settings),
        access_key_id: settings.accessKeyId,
        secret_access_key: settings.secretAccessKey,
        authentication_method: settings.accessKeyId ? "access-key" : "s3-iam-role",
        region: settings.region,
        bucket: settings.bucket,
        endpoint: settings.endpoint,
        prefix: "uploads/",
        // The bucket as a whole is public; R2 has no access rules per file and Amazon turns them off by default
        acl: false,
        additional_client_config: { ...S3_CLIENT_OPTIONS, forcePathStyle: Boolean(settings.endpoint) },
      }
    )
  }

  private async provider(): Promise<FileTypes.IFileProvider> {
    const { plan } = await getDesignStorage()
    if (this.made?.plan !== plan) this.made = { plan, provider: this.build(plan) }
    return this.made.provider
  }

  async upload(file: FileTypes.ProviderUploadFileDTO): Promise<FileTypes.ProviderFileResultDTO> {
    const provider = await this.provider()
    try {
      return await provider.upload({ ...file, filename: plainName(file.filename) })
    } catch (e) {
      if (e instanceof MedusaError) throw e
      // The admin shows this text next to the photo that was not saved
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Không lưu được file. ${explainS3Error(e).message}`)
    }
  }

  async delete(file: FileTypes.ProviderDeleteFileDTO | FileTypes.ProviderDeleteFileDTO[]): Promise<void> {
    await (await this.provider()).delete(file)
  }

  async getUploadStream(file: FileTypes.ProviderUploadStreamDTO): Promise<UploadStream> {
    return (await this.provider()).getUploadStream({ ...file, filename: plainName(file.filename) })
  }

  async getDownloadStream(file: FileTypes.ProviderGetFileDTO): Promise<Readable> {
    return (await this.provider()).getDownloadStream(file)
  }

  async getAsBuffer(file: FileTypes.ProviderGetFileDTO): Promise<Buffer> {
    return (await this.provider()).getAsBuffer(file)
  }

  async getPresignedDownloadUrl(file: FileTypes.ProviderGetFileDTO): Promise<string> {
    return (await this.provider()).getPresignedDownloadUrl(file)
  }

  /** Sends the browser through this server, like the local provider: straight to the bucket would need CORS rules on it */
  async getPresignedUploadUrl(file: FileTypes.ProviderGetPresignedUploadUrlDTO): Promise<FileTypes.ProviderFileResultDTO> {
    return { url: "/admin/uploads", key: file.filename }
  }
}
