/** Larger pictures are made smaller before they are sent: this is 38 cm at 300 dots per inch */
const LONGEST = 4500
const MAX_BYTES = 10 * 1024 * 1024
const THUMB = 400
/** Below this many dots per inch a print looks soft */
const SHARP_DPI = 150
/** How wide the editor puts a picture on a chest, in cm */
const USUAL_CM = 18

export type PictureFacts = { width: number; height: number; clear: boolean }
export type ReadyPicture = PictureFacts & { full: Blob; thumb: Blob; url: string }
export type Note = { good: boolean; text: string }

const cm = (n: number) => (Math.floor(n * 10) / 10).toLocaleString("vi-VN")

/** What the shop should know about a picture before it offers it */
export function pictureNotes({ width, height, clear }: PictureFacts): Note[] {
  const sharp = (width / SHARP_DPI) * 2.54
  const needed = Math.ceil(((USUAL_CM / 2.54) * SHARP_DPI) / 50) * 50
  return [
    sharp >= USUAL_CM
      ? { good: true, text: `Ảnh ${width} x ${height} px: in nét tới bề rộng ${cm(sharp)} cm.` }
      : { good: false, text: `Ảnh nhỏ (${width} x ${height} px): chỉ in nét tới bề rộng ${cm(sharp)} cm. Muốn in to hơn, hãy dùng ảnh rộng từ ${needed} px.` },
    clear
      ? { good: true, text: "Nền trong suốt: chỉ in phần hình." }
      : { good: false, text: "Ảnh không có nền trong suốt: cả khung nền sẽ bị in lên áo. Nếu không muốn vậy, hãy xoá nền rồi lưu thành file PNG." },
  ]
}

/** Kept as they are; anything else the browser can open is turned into one of them */
export function isKnownType(b: Uint8Array): boolean {
  const text = String.fromCharCode(...b.subarray(0, 12))
  return text.startsWith("\u0089PNG") || (text.startsWith("RIFF") && text.endsWith("WEBP")) || (b[0] === 0xff && b[1] === 0xd8)
}

function draw(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const pen = canvas.getContext("2d", { willReadFrequently: true })
  if (!pen) throw new Error("Trình duyệt không xử lý được ảnh này.")
  pen.imageSmoothingQuality = "high"
  pen.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** WebP where the browser can write it, PNG elsewhere: both keep a clear background */
async function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.95))
  if (!blob) throw new Error("Trình duyệt không xử lý được ảnh này.")
  return blob
}

function hasClearPixels(canvas: HTMLCanvasElement): boolean {
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height)
  let clear = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) clear++
  return clear > (data.length / 4) * 0.02
}

async function readFacts(source: Blob): Promise<{ bitmap: ImageBitmap; small: HTMLCanvasElement; facts: PictureFacts }> {
  const bitmap = await createImageBitmap(source).catch(() => null)
  if (!bitmap) throw new Error("Trình duyệt không mở được file này. Hãy dùng ảnh PNG, WebP hoặc JPG.")
  const { width, height } = bitmap
  const share = Math.min(1, THUMB / Math.max(width, height))
  const small = draw(bitmap, width * share, height * share)
  return { bitmap, small, facts: { width, height, clear: hasClearPixels(small) } }
}

/** Opens a chosen file and makes what is sent: the picture, smaller when it has to be, and its small copy */
export async function readyPicture(file: File): Promise<ReadyPicture> {
  const { bitmap, small, facts } = await readFacts(file)
  try {
    const share = Math.min(1, LONGEST / Math.max(facts.width, facts.height))
    const known = isKnownType(new Uint8Array(await file.slice(0, 12).arrayBuffer()))
    const sends = known && share === 1 && file.size <= MAX_BYTES
    const canvas = sends ? null : draw(bitmap, facts.width * share, facts.height * share)
    const full = canvas ? await encode(canvas) : file
    if (full.size > MAX_BYTES) throw new Error("Ảnh nặng quá, thu nhỏ rồi vẫn hơn 10 MB. Hãy dùng ảnh nhẹ hơn.")
    const size = canvas ? { width: canvas.width, height: canvas.height } : {}
    return { ...facts, ...size, full, thumb: await encode(small), url: URL.createObjectURL(full) }
  } finally {
    bitmap.close()
  }
}

/** The same facts about a picture that is stored already */
export async function factsOf(url: string): Promise<PictureFacts> {
  const res = await fetch(url, { credentials: "include" })
  if (!res.ok) throw new Error("Không tải được ảnh của mẫu.")
  const { bitmap, facts } = await readFacts(await res.blob())
  bitmap.close()
  return facts
}
