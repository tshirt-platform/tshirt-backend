import { randomUUID } from "node:crypto"
import { getDesignStorage, readDesignFile } from "../design-storage"
import { IMAGE_CONTENT_TYPE, type ImageInfo, type ImageType } from "../design-templates/image"
import { isSiteFileName, SITE_FILES } from "./file-names"

const MB = 1024 * 1024
type Rule = { maxBytes: number; minSide: number; maxSide: number; types: readonly ImageType[] }

export const SITE_UPLOADS = {
  logo: { maxBytes: 2 * MB, minSide: 32, maxSide: 2000, types: ["png", "webp", "jpg"] },
  // Safari shows nothing else on a tab
  favicon: { maxBytes: MB, minSide: 48, maxSide: 1024, types: ["png"] },
  // Chat apps do not all read WebP
  share: { maxBytes: 5 * MB, minSide: 600, maxSide: 4000, types: ["png", "jpg"] },
  content: { maxBytes: 5 * MB, minSide: 1, maxSide: 4000, types: ["png", "webp", "jpg"] },
} as const satisfies Record<string, Rule>
export type SiteUploadUse = keyof typeof SITE_UPLOADS
export const isSiteUploadUse = (use: unknown): use is SiteUploadUse => typeof use === "string" && Object.prototype.hasOwnProperty.call(SITE_UPLOADS, use)

const looksLikeSvg = (bytes: Buffer): boolean => /<svg[\s>]/i.test(bytes.toString("utf8", 0, 4096))

/** Why a picture cannot be used, or null. SVG is refused: it can carry scripts, and customers would open it on the shop's address */
export function siteImageProblem(use: SiteUploadUse, info: ImageInfo | null, bytes: Buffer): string | null {
  const { types, minSide, maxSide }: Rule = SITE_UPLOADS[use]
  const names = types.map((t) => ({ png: "PNG", webp: "WebP", jpg: "JPG" })[t]).join(", ")
  if (!info) return looksLikeSvg(bytes) ? `Không nhận file SVG. Hãy lưu thành PNG rồi tải lên.` : `File này không phải ảnh ${names}.`
  if (!types.includes(info.type)) return `Chỗ này chỉ nhận ảnh ${names}.`
  const size = `${info.width} x ${info.height} px`
  if (Math.max(info.width, info.height) < minSide) return `Ảnh nhỏ quá (${size}). Hãy dùng ảnh từ ${minSide} px trở lên.`
  if (Math.max(info.width, info.height) > maxSide) return `Ảnh lớn quá (${size}). Mỗi cạnh tối đa ${maxSide} px.`
  if (use === "favicon" && info.width !== info.height) return `Biểu tượng phải là ảnh vuông (ảnh này ${size}).`
  return null
}

/** Stores a checked picture under a new name, so an address never changes what it shows. Returns what to save for it */
export async function storeSiteFile(bytes: Buffer, type: ImageType): Promise<string> {
  const name = `${randomUUID()}.${type}`
  await (await getDesignStorage()).put(`site-files/${name}`, bytes, IMAGE_CONTENT_TYPE[type])
  return SITE_FILES + name
}

/** Only names of our own making: a name from a request must not reach another file in the same bucket */
export async function readSiteFile(name: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!isSiteFileName(name)) return null
  const bytes = await readDesignFile(`site-files/${name}`)
  return bytes && { bytes, contentType: IMAGE_CONTENT_TYPE[name.slice(name.lastIndexOf(".") + 1) as ImageType] }
}
