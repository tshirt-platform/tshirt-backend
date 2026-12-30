import type { Mockup } from "../../lib/api"

/** A CSS width at which the whole photo is visible without scrolling, tall or wide */
export const fitWidth = (m: Mockup) => `min(100%, ${((62 * m.width) / m.height).toFixed(1)}vh)`
