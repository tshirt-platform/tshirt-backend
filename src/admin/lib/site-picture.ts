import type { SiteUploadUse } from "./site"
import { draw } from "./template-encode"

const MB = 1024 * 1024
/** Larger pictures are made smaller before they are sent; the server's own limits are in lib/site/files */
const SIZES: Record<SiteUploadUse, { longest: number; maxBytes: number; types: string[]; square?: boolean }> = {
  logo: { longest: 1200, maxBytes: 2 * MB, types: ["image/webp", "image/png", "image/jpeg"] },
  favicon: { longest: 512, maxBytes: MB, types: ["image/png"], square: true },
  share: { longest: 2000, maxBytes: 5 * MB, types: ["image/jpeg", "image/png"] },
  content: { longest: 2000, maxBytes: 5 * MB, types: ["image/webp", "image/png", "image/jpeg"] },
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("Trình duyệt không xử lý được ảnh này."))), type, 0.9))

/** What is sent for a chosen file: the file itself when it fits, else a smaller copy in a type this use allows */
export async function readySitePicture(file: File, use: SiteUploadUse): Promise<Blob> {
  const { longest, maxBytes, types, square } = SIZES[use]
  if (file.type === "image/svg+xml") throw new Error("Không nhận file SVG. Hãy lưu thành PNG rồi tải lên.")
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error("Trình duyệt không mở được file này. Hãy dùng ảnh PNG, WebP hoặc JPG.")
  try {
    const { width, height } = bitmap
    if (square && Math.max(width, height) < 48) throw new Error(`Ảnh nhỏ quá (${width} x ${height} px). Hãy dùng ảnh từ 48 px trở lên.`)
    const fits = Math.max(width, height) <= longest && file.size <= maxBytes && types.includes(file.type)
    if (fits && (!square || width === height)) return file
    let share = Math.min(1, longest / Math.max(width, height))
    for (let tries = 0; tries < 4; tries++, share *= 0.7) {
      const canvas = square ? onSquare(bitmap, Math.round(Math.max(width, height) * share)) : draw(bitmap, width * share, height * share)
      // Safari writes PNG when it is asked for WebP, which every use but `share` takes as well
      const blob = await toBlob(canvas, types[0])
      if (blob.size <= maxBytes) return blob
    }
    throw new Error("Ảnh nặng quá, thu nhỏ rồi vẫn chưa vừa. Hãy dùng ảnh nhỏ hơn.")
  } finally {
    bitmap.close()
  }
}

/** The whole picture in the middle of a clear square */
function onSquare(bitmap: ImageBitmap, side: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = side
  const share = side / Math.max(bitmap.width, bitmap.height)
  const [w, h] = [bitmap.width * share, bitmap.height * share]
  const pen = canvas.getContext("2d")
  if (!pen) throw new Error("Trình duyệt không xử lý được ảnh này.")
  pen.imageSmoothingQuality = "high"
  pen.drawImage(bitmap, (side - w) / 2, (side - h) / 2, w, h)
  return canvas
}
