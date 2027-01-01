export interface SiteColors {
  ink: string
  accent: string
  leaf: string
  sun: string
  background: string
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** From 1 (the same) to 21 (black on white). Ordinary text needs 4.5 */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

export const READABLE = 4.5

const PAIRS: { text: string; on: keyof SiteColors; of: (c: SiteColors) => [string, string] }[] = [
  { text: "Chữ trên nền trang", on: "background", of: (c) => [c.ink, c.background] },
  { text: "Chữ trên màu nhấn", on: "accent", of: (c) => [c.ink, c.accent] },
  { text: "Chữ trên màu phần quy trình in", on: "leaf", of: (c) => [c.ink, c.leaf] },
  { text: "Chữ trên màu phần giá và nút nổi bật", on: "sun", of: (c) => [c.ink, c.sun] },
  { text: "Chữ trắng trên màu chữ chính (nút, phần cuối trang)", on: "ink", of: (c) => ["#ffffff", c.ink] },
]

/** The places where the store puts words on a colour and these colours make them hard to read */
export const contrastProblems = (colors: SiteColors): { text: string; on: keyof SiteColors; ratio: number }[] =>
  PAIRS.map(({ text, on, of }) => ({ text, on, ratio: contrast(...of(colors)) })).filter((p) => p.ratio < READABLE)
