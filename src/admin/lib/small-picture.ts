const EDGE = 320

/** A proof small enough to put dozens of them on one sheet; null when the browser cannot read it */
export async function smallPicture(file: Blob): Promise<string | null> {
  try {
    const image = await createImageBitmap(file)
    const scale = Math.min(1, EDGE / Math.max(image.width, image.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height)
    image.close()
    return canvas.toDataURL("image/jpeg", 0.8)
  } catch {
    return null
  }
}
