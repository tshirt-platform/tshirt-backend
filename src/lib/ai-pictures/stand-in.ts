import { setTimeout as wait } from "node:timers/promises"
import { PictureError, type PictureProvider } from "./provider"
import { flowerPng } from "./stand-in-png"

const COLOURS: [number, number, number][] = [[255, 95, 168], [46, 125, 90], [60, 90, 220], [230, 80, 40]]
const DELAY_MS = 1_500

/**
 * Takes the place of a service in development and tests: no network, no money. Words in the description
 * bring out what a real service does now and then.
 */
export const standIn: PictureProvider = {
  id: "stand-in",
  label: "Thử nghiệm (vẽ hình mẫu, không tốn tiền)",
  keyUrl: null,
  qualities: [
    { id: "small", label: "Nhỏ", usd: 0, pixels: 1024 },
    { id: "large", label: "Lớn", usd: 0, pixels: 2048 },
  ],

  async draw(key, { prompt, count, quality, signal }) {
    await this.check(key, signal)
    if (prompt.includes("[refuse]")) throw new PictureError("refused", "The stand-in refuses this", 0)
    if (prompt.includes("[fail]")) throw new PictureError("failed", "The stand-in fails")
    try {
      await wait(prompt.includes("[slow]") ? 12_000 : DELAY_MS, undefined, { signal })
    } catch {
      throw new PictureError("timeout", "The stand-in was stopped")
    }
    const pictures = Array.from({ length: count }, (_, i) => flowerPng(quality.pixels, 5 + i, COLOURS[i % COLOURS.length]))
    return { pictures, charged: count }
  },

  async check(key) {
    if (key.startsWith("wrong")) throw new PictureError("bad_key", "The stand-in does not take this key", 0)
  },
}
