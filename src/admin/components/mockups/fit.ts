import type { Mockup } from "../../lib/api"

const CLOSE_SHAPE = 1.25
/** Middle of a chest print, 0..1 down the print area */
const CHEST = 0.24

/** Styles for a frame that shows only the chest, and for the whole photo inside it */
export function closeUp({ mesh, width, height }: Pick<Mockup, "mesh" | "width" | "height">) {
  const [top, next] = mesh
  // Never beyond the photo, and never so close that nothing can be recognised
  const most = Math.min(1, CLOSE_SHAPE / (width / height))
  const share = Math.max(0.15, Math.min(most, ((top[2][0] - top[0][0]) * 1.12) / 1000))
  const along = CHEST * 3 // rows of the mesh lie a third of the print apart
  const x = (top[1][0] + (next[1][0] - top[1][0]) * along) / 1000
  const y = ((top[1][1] + (next[1][1] - top[1][1]) * along) / 1000) * (width / height)
  const tall = share * (width / height) / CLOSE_SHAPE // the frame's height, as a share of the photo's
  const from = (middle: number, size: number) => Math.max(0, Math.min(1 - size, middle - size / 2))
  return {
    frame: { aspectRatio: `${CLOSE_SHAPE}` },
    photo: {
      width: `${100 / share}%`,
      height: `${100 / tall}%`,
      left: `${(-100 * from(x, share)) / share}%`,
      top: `${(-100 * from(y, tall)) / tall}%`,
    },
  }
}

/** A CSS width at which the whole photo is visible without scrolling, tall or wide */
export const fitWidth = (m: Mockup) => `min(100%, ${((62 * m.width) / m.height).toFixed(1)}vh)`
