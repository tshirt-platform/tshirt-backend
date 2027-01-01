import { z } from "zod"
import { renderHeaders, renderUrl } from "../../lib/render-service"

/** EDITOR_PRINT_WIDTH in tshirt-store: a scene is this wide, whatever the size of the print */
const SCENE_WIDTH = 800
/** What tshirt-render takes at once */
const MOST = 4
const TIMEOUT_MS = 180_000
const MAX_PNG_BYTES = 150 * 1024 * 1024

const n = z.number().finite()
const origin = z.union([z.enum(["left", "center", "right", "top", "bottom"]), n]).default("center")
const nodeSchema = z.object({
  drawn: z.literal(true),
  visible: z.literal(true).default(true),
  src: z.string(),
  left: n, top: n, width: n.positive(), height: n.positive(),
  scaleX: n.default(1), scaleY: n.default(1), angle: n.default(0),
  originX: origin, originY: origin,
  flipX: z.boolean().default(false), flipY: z.boolean().default(false),
  // The editor does neither; a picture that is cut or slanted is left as it is
  cropX: z.literal(0).default(0), cropY: z.literal(0).default(0),
  skewX: z.literal(0).default(0), skewY: z.literal(0).default(0),
})
type Node = z.infer<typeof nodeSchema>
const sceneSchema = z.object({ objects: z.array(z.unknown()).default([]), images: z.record(z.string()).default({}) })

/** From the square 0..1 to shares of the print's width: a, b, c, d, e, f as on a canvas */
export type Place = [number, number, number, number, number, number]
export type DrawnPicture = { bytes: Uint8Array; place: Place }
/** Draws the small AI pictures in an artwork again at print size */
export type Sharpen = (artwork: Uint8Array, pictures: DrawnPicture[]) => Promise<Uint8Array>

const SHARE: Record<string, number> = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 }
const shareOf = (o: string | number) => (typeof o === "number" ? o : SHARE[o])

function placeOf(node: Node): Place {
  const turn = (node.angle * Math.PI) / 180
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const [wide, high] = [node.width * node.scaleX, node.height * node.scaleY]
  // From the point the editor holds it by to its middle, and from there to the corner
  const [dx, dy] = [(0.5 - shareOf(node.originX)) * wide, (0.5 - shareOf(node.originY)) * high]
  const middle = [node.left + cos * dx - sin * dy, node.top + sin * dx + cos * dy]
  const [w, h] = [node.flipX ? -wide : wide, node.flipY ? -high : high]
  const [a, b, c, d] = [cos * w, sin * w, -sin * h, cos * h]
  return [a, b, c, d, middle[0] - (a + c) / 2, middle[1] - (b + d) / 2].map((v) => v / SCENE_WIDTH) as Place
}

/** The AI pictures in a saved scene, largest first. A customer can change what is in it, so nothing here is trusted */
export function drawnPictures(json: Uint8Array): DrawnPicture[] {
  const { objects, images } = sceneSchema.parse(JSON.parse(Buffer.from(json).toString("utf8")))
  return objects.flatMap((object) => {
    const node = nodeSchema.safeParse(object)
    if (!node.success) return []
    const data = images[node.data.src.replace(/^embedded:/, "")]
    const base64 = /^data:image\/(?:png|webp|jpeg);base64,(.+)$/s.exec(data ?? "")?.[1]
    return base64 ? [{ bytes: new Uint8Array(Buffer.from(base64, "base64")), place: placeOf(node.data) }] : []
  }).sort((a, b) => Math.hypot(b.place[0], b.place[1]) - Math.hypot(a.place[0], a.place[1]))
}

export const requestSharpen: Sharpen = async (artwork, pictures) => {
  const form = new FormData()
  form.set("artwork", new Blob([new Uint8Array(artwork)], { type: "image/png" }), "artwork.png")
  for (const { bytes } of pictures) form.append("pictures", new Blob([new Uint8Array(bytes)]), "picture")
  form.set("job", JSON.stringify({ places: pictures.map((p) => p.place) }))
  const res = await fetch(renderUrl("/sharpen"), {
    method: "POST", headers: renderHeaders(), body: form, signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`The render service answered ${res.status}: ${(await res.text()).slice(0, 300)}`)
  if (Number(res.headers.get("content-length") ?? 0) > MAX_PNG_BYTES) throw new Error("The sharpened artwork is too large")
  return new Uint8Array(await res.arrayBuffer())
}

/**
 * The artwork as it should be printed. Customers only ever get small AI pictures, so that is what their browser put
 * into the print file. `soft` when one may still be in there: the package goes out all the same, and says so.
 */
export async function sharpenDrawn(
  artwork: Uint8Array, loadScene: () => Promise<Uint8Array>, sharpen: Sharpen, warn: (message: string) => void
): Promise<{ artwork: Uint8Array; soft: boolean }> {
  try {
    const pictures = drawnPictures(await loadScene())
    if (pictures.length === 0) return { artwork, soft: false }
    return { artwork: await sharpen(artwork, pictures.slice(0, MOST)), soft: pictures.length > MOST }
  } catch (e) {
    warn(`AI pictures not made sharp: ${e instanceof Error ? e.message : String(e)}`)
    return { artwork, soft: true }
  }
}
