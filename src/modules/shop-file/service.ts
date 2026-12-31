import type { Readable, Writable } from "node:stream"
import { pipeline } from "node:stream/promises"
import type { FileTypes, Logger } from "@medusajs/framework/types"
import { AbstractFileProviderService, MedusaError } from "@medusajs/framework/utils"
import { getDesignStorage, openStoredFile, type StoragePlan } from "../../lib/design-storage"
import { encryptStream } from "../../lib/private-files/cipher"
import { isPrivateKey, newPrivateName, openPrivateFile, privateFileUrl } from "../../lib/private-files/files"
import { explainS3Error } from "../../lib/storage-settings/problems"
import { isPrivateUpload, plainName, readableName } from "./file-names"
import { uploadTarget, type UploadTarget } from "./upload-target"

type UploadStream = { writeStream: Writable; promise: Promise<FileTypes.ProviderFileResultDTO>; url: string; fileKey: string }

/** The same reading of an upload's text as in Medusa's own providers: base64, else text or bytes by its type */
function contentOf({ content, mimeType }: FileTypes.ProviderUploadFileDTO): Buffer {
  const bytes = Buffer.from(content, "base64")
  if (bytes.toString("base64") === content) return bytes
  return Buffer.from(content, /^text\/|csv|json|xml/.test(mimeType) ? "utf8" : "latin1")
}

/** The admin shows this text next to the file that was not saved */
const refused = (e: unknown) =>
  e instanceof MedusaError ? e : new MedusaError(MedusaError.Types.NOT_ALLOWED, `Không lưu được file. ${explainS3Error(e).message}`)

/**
 * Medusa's File Module on the shop's own storage, the same bucket as the designs. The bucket is public, so
 * whatever is not meant for customers is encrypted before it is stored and only readable through this server.
 */
export default class ShopFileProvider extends AbstractFileProviderService {
  static identifier = "shop-file"
  private readonly logger: Logger
  private made: { plan: StoragePlan; target: UploadTarget } | null = null

  constructor({ logger }: { logger: Logger }) {
    super()
    this.logger = logger
  }

  private async target(): Promise<UploadTarget> {
    const { plan } = await getDesignStorage()
    if (this.made?.plan !== plan) this.made = { plan, target: uploadTarget(plan, this.logger) }
    return this.made.target
  }

  async upload(file: FileTypes.ProviderUploadFileDTO): Promise<FileTypes.ProviderFileResultDTO> {
    try {
      if (!isPrivateUpload(file)) {
        return await (await this.target()).photos.upload({ ...file, filename: plainName(file.filename) })
      }
      const { writeStream, promise } = await this.sealedStream(file)
      writeStream.end(contentOf(file))
      return await promise
    } catch (e) {
      throw refused(e)
    }
  }

  async getUploadStream(file: FileTypes.ProviderUploadStreamDTO): Promise<UploadStream> {
    if (isPrivateUpload(file)) return this.sealedStream(file)
    return (await this.target()).photos.getUploadStream({ ...file, filename: plainName(file.filename) })
  }

  private async sealedStream(file: FileTypes.ProviderUploadStreamDTO): Promise<UploadStream> {
    const { id, filename } = newPrivateName()
    const inner = await (await this.target()).sealed.getUploadStream({
      filename, mimeType: "application/octet-stream", access: "public",
    })
    const writeStream = encryptStream(id, { filename: readableName(file.filename).slice(0, 300), mimeType: file.mimeType })
    // When the bucket refuses, the writer is told; otherwise it would wait for room that never comes
    inner.promise.catch((e: Error) => writeStream.destroy(e))
    const url = privateFileUrl(inner.fileKey)
    const promise = Promise.all([inner.promise, pipeline(writeStream, inner.writeStream)]).then(() => ({ key: inner.fileKey, url }))
    // Whoever writes may give up before looking at the result
    promise.catch(() => undefined)
    return { writeStream, promise, url, fileKey: inner.fileKey }
  }

  async delete(input: FileTypes.ProviderDeleteFileDTO | FileTypes.ProviderDeleteFileDTO[]): Promise<void> {
    const { stores } = await getDesignStorage()
    // The file may be from before the shop changed its storage; removing what is not there does nothing
    for (const { fileKey } of Array.isArray(input) ? input : [input]) {
      for (const store of stores) {
        await store.remove(fileKey).catch((e: Error) => this.logger.error(`${fileKey} was not removed from ${store.address}`, e))
      }
    }
  }

  async getDownloadStream({ fileKey }: FileTypes.ProviderGetFileDTO): Promise<Readable> {
    const stream = isPrivateKey(fileKey) ? (await openPrivateFile(fileKey))?.content : await openStoredFile(fileKey)
    if (!stream) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy file này. Có thể file đã hết hạn")
    return stream
  }

  async getAsBuffer(file: FileTypes.ProviderGetFileDTO): Promise<Buffer> {
    return Buffer.concat(await (await this.getDownloadStream(file)).toArray())
  }

  /** Not signed: a photo is public anyway, and a private file asks for the admin's login */
  async getPresignedDownloadUrl({ fileKey }: FileTypes.ProviderGetFileDTO): Promise<string> {
    if (isPrivateKey(fileKey)) return privateFileUrl(fileKey)
    const url = await (await getDesignStorage()).addressOf(fileKey)
    if (!url) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy file này")
    return url
  }

  /** Sends the browser through this server, like the local provider: straight to the bucket would need CORS rules on it */
  async getPresignedUploadUrl(file: FileTypes.ProviderGetPresignedUploadUrlDTO): Promise<FileTypes.ProviderFileResultDTO> {
    return { url: "/admin/uploads", key: file.filename }
  }
}
