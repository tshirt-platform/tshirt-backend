export const MAX_BYTES = 10 * 1024 * 1024
const TRIES = 3

export function draw(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const pen = canvas.getContext("2d", { willReadFrequently: true })
  if (!pen) throw new Error("Trình duyệt không xử lý được ảnh này.")
  pen.imageSmoothingQuality = "high"
  pen.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

async function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.95))
  if (!blob) throw new Error("Trình duyệt không xử lý được ảnh này.")
  return blob
}

/** WebP where the browser can write it, PNG elsewhere (Safari): both keep a clear background */
export const encode = (canvas: HTMLCanvasElement): Promise<Blob> => toBlob(canvas, "image/webp")

/** Not one pixel lets the cloth through, so that nothing is lost without transparency */
function isSolid(canvas: HTMLCanvasElement): boolean {
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return false
  return true
}

export type Encoded = { blob: Blob; width: number; height: number }

/** A file the server takes: as JPEG where PNG is too heavy and nothing is clear, else with fewer pixels */
export async function encodeWithin(canvas: HTMLCanvasElement, maxBytes = MAX_BYTES): Promise<Encoded> {
  let blob = await encode(canvas)
  const type = blob.size > maxBytes && blob.type === "image/png" && isSolid(canvas) ? "image/jpeg" : "image/webp"
  if (type === "image/jpeg") blob = await toBlob(canvas, type)
  let sheet = canvas
  // The weight goes with the number of pixels, more or less
  const lighter = () => Math.sqrt(maxBytes / blob.size) * 0.93
  for (let i = 0; i < TRIES && blob.size > maxBytes; i++) {
    const share = lighter()
    sheet = draw(canvas, sheet.width * share, sheet.height * share)
    blob = await toBlob(sheet, type)
  }
  if (blob.size > maxBytes) {
    const side = Math.floor((Math.max(sheet.width, sheet.height) * lighter()) / 100) * 100
    throw new Error(`Ảnh nặng quá, thu nhỏ rồi vẫn hơn ${maxBytes / 1024 / 1024} MB. Hãy lưu lại ảnh với cạnh dài khoảng ${Math.max(200, side)} px.`)
  }
  return { blob, width: sheet.width, height: sheet.height }
}
