export type ImageType = "png" | "webp" | "jpg"
export interface ImageInfo {
  type: ImageType
  width: number
  height: number
}

export const IMAGE_CONTENT_TYPE: Record<ImageType, string> = { png: "image/png", webp: "image/webp", jpg: "image/jpeg" }

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function readPng(b: Buffer): ImageInfo | null {
  if (b.length < 33 || b.toString("latin1", 12, 16) !== "IHDR") return null
  return { type: "png", width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
}

function readWebp(b: Buffer): ImageInfo | null {
  if (b.length < 30) return null
  const chunk = b.toString("latin1", 12, 16)
  if (chunk === "VP8X") return { type: "webp", width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 }
  if (chunk === "VP8 ") return { type: "webp", width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21)
    return { type: "webp", width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
  }
  return null
}

function readJpeg(b: Buffer): ImageInfo | null {
  let at = 2
  while (at + 9 < b.length) {
    if (b[at] !== 0xff) return null
    const marker = b[at + 1]
    if (marker === 0xff) {
      at += 1 // padding
      continue
    }
    // Start of frame, whichever way it is coded. C4, C8 and CC are other tables in the same range
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { type: "jpg", width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) }
    }
    if (marker === 0xda) return null
    at += 2 + b.readUInt16BE(at + 2)
  }
  return null
}

/** What a picture is by its own bytes, whatever its name says; null for anything but PNG, WebP and JPEG */
export function readImage(bytes: Buffer): ImageInfo | null {
  const info = bytes.subarray(0, 8).equals(PNG)
    ? readPng(bytes)
    : bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP"
      ? readWebp(bytes)
      : bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
        ? readJpeg(bytes)
        : null
  return info && info.width > 0 && info.height > 0 ? info : null
}

const MB = 1024 * 1024
export const UPLOADS = {
  // The admin page shrinks larger pictures before it sends them
  picture: { maxBytes: 10 * MB, minSide: 200, maxSide: 5000 },
  thumb: { maxBytes: MB, minSide: 1, maxSide: 1000 },
} as const
export type UploadUse = keyof typeof UPLOADS

/** Why a picture cannot be used, or null */
export function imageProblem(use: UploadUse, info: ImageInfo | null): string | null {
  if (!info) return "File này không phải ảnh PNG, WebP hoặc JPG."
  const { minSide, maxSide } = UPLOADS[use]
  if (Math.max(info.width, info.height) < minSide) return `Ảnh nhỏ quá (${info.width} x ${info.height} px). Hãy dùng ảnh từ ${minSide} px trở lên.`
  if (Math.max(info.width, info.height) > maxSide) return `Ảnh lớn quá (${info.width} x ${info.height} px). Mỗi cạnh tối đa ${maxSide} px.`
  return null
}
