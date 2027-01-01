import { contrast, deriveColors, type ChosenColors } from "./derive-colors"

export type SiteColors = ChosenColors

/** Where words of the chosen ink stand, and what the store puts there in its place when they could not be read */
const PLACES = [
  { text: "Chữ trên nền trang", on: "background", words: "ink" },
  { text: "Chữ trên màu nhấn", on: "accent", words: "onAccent" },
  { text: "Chữ trên màu phần quy trình in", on: "leaf", words: "onLeaf" },
  { text: "Chữ trên màu phần giá và nút nổi bật", on: "sun", words: "onSun" },
] as const

/** The places where the store does not use the chosen ink, because these colours make it hard to read */
export function contrastProblems(colors: SiteColors): { text: string; on: keyof SiteColors; ratio: number }[] {
  const shown = deriveColors(colors)
  return PLACES.filter(({ words }) => shown[words] !== colors.ink).map(({ text, on }) => ({ text, on, ratio: contrast(colors.ink, colors[on]) }))
}
