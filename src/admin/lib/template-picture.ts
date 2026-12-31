import { draw, encode, encodeWithin, MAX_BYTES } from "./template-encode"

/** Larger pictures are made smaller before they are sent: this is 38 cm at 300 dots per inch */
const LONGEST = 4500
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
    const made = sends ? null : await encodeWithin(draw(bitmap, facts.width * share, facts.height * share))
    const full = made?.blob ?? file
    const size = made && { width: made.width, height: made.height }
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
