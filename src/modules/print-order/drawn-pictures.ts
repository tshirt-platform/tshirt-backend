import { z } from "zod"
import { renderHeaders, renderUrl } from "../../lib/render-service"

/** EDITOR_PRINT_WIDTH in tshirt-store: a scene is this wide, whatever the size of the print */
const SCENE_WIDTH = 800
/** The most one side gets: each takes some 20 seconds */
const MOST = 8
/** More objects marked as AI pictures than this are not even looked at */
const MOST_CHECKED = 300
const DATA_URL = /^data:image\/(?:png|webp);base64,/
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
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

/** From the square 0..1 to shares of the print's width: a, b, c, d, e, f as on a canvas */
export type Place = [number, number, number, number, number, number]
export type DrawnPicture = { bytes: Uint8Array; place: Place }
/** Become warnings on the work order */
export type SharpenProblem = "not_sharpened" | "outline_soft" | "lettering_unsure" | "scene_unreadable"
/** Draws one small AI picture in an artwork again at print size, or throws when the time is up */
export type Sharpen = (artwork: Uint8Array, picture: DrawnPicture, msLeft: number) => Promise<{ artwork: Uint8Array; problem: SharpenProblem | null }>

const SHARE: Record<string, number> = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 }
const sizeOf = (p: Place) => Math.hypot(p[0], p[1]) * Math.hypot(p[2], p[3])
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

/**
 * The AI pictures in a saved scene, largest first, and how many more there are than can be done. A customer can change
 * what is in a scene, so nothing here is trusted: a scene can hold millions of objects, and checking each would stop the
 * whole server. A picture is only unpacked once it is known to be one of the few.
 */
export function drawnPictures(json: Uint8Array): { pictures: DrawnPicture[]; skipped: number } {
  const scene: unknown = JSON.parse(Buffer.from(json).toString("utf8"))
  if (!isRecord(scene)) throw new Error("not a scene")
  const objects: unknown[] = Array.isArray(scene.objects) ? scene.objects : []
  const images = isRecord(scene.images) ? scene.images : {}
  const dataOf = (image: string): string => {
    const data = Object.prototype.hasOwnProperty.call(images, image) ? images[image] : null
    return typeof data === "string" && DATA_URL.test(data.slice(0, 40)) ? data : ""
  }

  const drawn = objects.filter((object) => isRecord(object) && object.drawn === true)
  const found = drawn.slice(0, MOST_CHECKED).flatMap((object) => {
    const node = nodeSchema.safeParse(object)
    if (!node.success) return []
    const image = node.data.src.replace(/^embedded:/, "")
    return dataOf(image) ? [{ image, place: placeOf(node.data) }] : []
  }).sort((a, b) => sizeOf(b.place) - sizeOf(a.place))

  const unpacked = new Map<string, Uint8Array>()
  const bytesOf = (image: string): Uint8Array => {
    const known = unpacked.get(image) ?? new Uint8Array(Buffer.from(dataOf(image).replace(DATA_URL, ""), "base64"))
    unpacked.set(image, known)
    return known
  }
  const pictures = found.slice(0, MOST).map(({ image, place }) => ({ bytes: bytesOf(image), place }))
  return { pictures, skipped: Math.max(0, drawn.length - MOST_CHECKED) + found.length - pictures.length }
}

/** How long a download may spend on this. The proxy in front of the server gives up on a silent answer, often after 60 */
export function sharpenSeconds(raw: string | undefined = process.env.SHARPEN_SECONDS): number {
  const seconds = Number(raw)
  return raw && seconds >= 5 && seconds <= 600 ? seconds : 40
}

/** What the renderer says in X-Sharpen. Anything else counts as not done */
const PROBLEM: Record<string, SharpenProblem | null> = { sharp: null, part: "outline_soft", doubt: "lettering_unsure" }
export const problemOf = (how: string | null): SharpenProblem | null =>
  how !== null && Object.prototype.hasOwnProperty.call(PROBLEM, how) ? PROBLEM[how] : "not_sharpened"

/** The renderer finishes and keeps what it has begun, so the next download of the package goes on from there */
export const requestSharpen: Sharpen = async (artwork, { bytes, place }, msLeft) => {
  const form = new FormData()
  form.set("artwork", new Blob([new Uint8Array(artwork)], { type: "image/png" }), "artwork.png")
  form.set("pictures", new Blob([new Uint8Array(bytes)]), "picture")
  form.set("job", JSON.stringify({ places: [place], seconds: msLeft / 1000 }))
  const res = await fetch(renderUrl("/sharpen"), {
    method: "POST", headers: renderHeaders(), body: form, signal: AbortSignal.timeout(msLeft),
  })
  if (!res.ok) throw new Error(`The render service answered ${res.status}: ${(await res.text()).slice(0, 300)}`)
  if (Number(res.headers.get("content-length") ?? 0) > MAX_PNG_BYTES) throw new Error("The sharpened artwork is too large")
  return { artwork: new Uint8Array(await res.arrayBuffer()), problem: problemOf(res.headers.get("x-sharpen")) }
}

/**
 * The artwork as it should be printed. Customers only ever get small AI pictures, so that is what their browser put
 * into the print file. Whatever goes wrong here, the package goes out all the same, and says so.
 */
export async function sharpenDrawn(
  uploaded: Uint8Array, loadScene: () => Promise<Uint8Array>, sharpen: Sharpen, warn: (message: string) => void,
  seconds = sharpenSeconds()
): Promise<{ artwork: Uint8Array; problems: SharpenProblem[] }> {
  let found: ReturnType<typeof drawnPictures>
  try {
    found = drawnPictures(await loadScene())
  } catch (e) {
    warn(`saved design not read: ${e instanceof Error ? e.message : String(e)}`)
    return { artwork: uploaded, problems: ["scene_unreadable"] }
  }
  const problems = new Set<SharpenProblem>(found.skipped > 0 ? ["not_sharpened"] : [])
  let artwork = uploaded
  const until = Date.now() + seconds * 1000
  // One after the other: each works on what the last one made
  for (const picture of found.pictures) {
    const msLeft = until - Date.now()
    try {
      if (msLeft < 500) throw new Error(`no time left of ${seconds} seconds`)
      const done = await sharpen(artwork, picture, msLeft)
      artwork = done.artwork
      if (done.problem) problems.add(done.problem)
    } catch (e) {
      warn(`AI picture not made sharp: ${e instanceof Error ? e.message : String(e)}`)
      problems.add("not_sharpened")
      if (until - Date.now() < 500) break
    }
  }
  return { artwork, problems: [...problems] }
}
