/** The render service works at 1800 px across. Twice that leaves room, and stays far below its upload limit */
const SEND_WIDTH = 3600
const QUALITY = 0.95

export const sendSize = (width: number, height: number): { width: number; height: number } => {
  const share = Math.min(1, SEND_WIDTH / width)
  return { width: Math.round(width * share), height: Math.max(1, Math.round(height * share)) }
}

/**
 * Makes a photo ready to upload. Retouched camera files are often 50 to 200 MB, far more than a mockup
 * needs. Drawing it here also turns it upright and brings AdobeRGB or ProPhoto colours to sRGB, which the
 * render service does not do.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  let picture: ImageBitmap
  try {
    picture = await createImageBitmap(file)
  } catch {
    throw new Error("Trình duyệt không mở được file này. Ảnh RAW, PSD hoặc TIFF cần xuất ra JPG hoặc PNG trước.")
  }
  try {
    const { width, height } = sendSize(picture.width, picture.height)
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const pen = canvas.getContext("2d")
    if (!pen) throw new Error("Trình duyệt không xử lý được ảnh này.")
    pen.fillStyle = "#fff" // a JPEG has no clear pixels; they would turn black
    pen.fillRect(0, 0, width, height)
    pen.imageSmoothingQuality = "high"
    pen.drawImage(picture, 0, 0, width, height)
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", QUALITY))
    if (!small) throw new Error("Trình duyệt không xử lý được ảnh này.")
    return small
  } finally {
    picture.close()
  }
}
