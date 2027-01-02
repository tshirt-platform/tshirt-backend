import { DEFAULT_GARMENT_COLORS, type GarmentColor } from "@tshirt-platform/shared"

/** What shops call this option. The store reads the same names: `lib/product/variants.ts` in tshirt-store */
const COLOR_OPTION = /^(colou?rs?|màu( sắc| vải| áo)?)$/

interface Option { title?: string | null; values?: { value: string }[] | null }

const key = (name: string) => name.trim().toLowerCase().normalize("NFC")
const has = (names: string[], name: string) => names.some((n) => key(n) === key(name))

/** The colours the product is sold in, as its own options name them; null when it has no such option */
export function soldColors(options: Option[] | null | undefined): string[] | null {
  const option = options?.find((o) => COLOR_OPTION.test(key(o.title ?? "")))
  return option ? (option.values ?? []).map((v) => v.value) : null
}

/** Colours customers do not get to see, because nobody said yet what they look like */
export const missingColors = (sold: string[] | null, colors: GarmentColor[]): string[] =>
  (sold ?? []).filter((name) => !has(colors.map((c) => c.name), name))

export const isSold = (sold: string[] | null, name: string): boolean => sold === null || has(sold, name)

/** A row for a colour. Only the usual ones have a shade already: one we do not know is left for the shop to choose */
export const rowFor = (name: string): GarmentColor => {
  const usual = DEFAULT_GARMENT_COLORS.find((c) => key(c.name) === key(name))
  return usual ? { ...usual, name } : { name, hex: "", is_dark: false, needs_underbase: true }
}

const HEX = /^#[0-9a-f]{6}$/i
export const isHex = (hex: string): boolean => HEX.test(hex)

/** The first shade of a row also says whether the cloth is dark and wants white under the ink. Later ones leave that alone */
export function shaded(color: GarmentColor, hex: string): GarmentColor {
  if (isHex(color.hex) || !isHex(hex)) return { ...color, hex }
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return { ...color, hex, is_dark: 0.299 * r + 0.587 * g + 0.114 * b < 128, needs_underbase: Math.min(r, g, b) < 0xee }
}
