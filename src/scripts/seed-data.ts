// Shared data definitions for seed scripts
import {
  DEFAULT_PRINT_CONFIG_META,
  panelRow,
  suggestPrintSetup,
  toGarmentMeasurements,
  type PrintConfigMeta,
  type ShirtType,
} from "@tshirt-platform/shared"
import { PRODUCTS, type ProductDef } from "./seed-catalog"

export const COLORS = [
  "Trắng",
  "Đen",
  "Xám nhạt",
  "Xám đậm",
  "Đỏ",
  "Xanh dương",
  "Xanh lá",
  "Vàng",
  "Navy",
  "Kem",
]

export const SIZES = ["S", "M", "L", "XL", "XXL"]

export const COLLECTIONS = [
  { title: "T-shirt", handle: "tshirt" },
  { title: "Polo", handle: "polo" },
  { title: "Hoodie", handle: "hoodie" },
  { title: "Túi vải", handle: "tote" },
]

export { PRODUCTS, type ProductDef }

export const sizesOf = (product: ProductDef): string[] => product.sizes ?? product.kids?.chart.map((r) => r.size) ?? SIZES
export const colorsOf = (product: ProductDef): string[] => product.colors ?? COLORS

/** "Xám nhạt" becomes XAM-NHAT */
const skuPart = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "-")
    .toUpperCase()

export function buildVariants(product: ProductDef): Array<{
  title: string
  sku: string
  options: Record<string, string>
  prices: Array<{ amount: number; currency_code: string }>
}> {
  const skuBase = product.handle.toUpperCase().replace(/-/g, "_")
  return colorsOf(product).flatMap((color) =>
    sizesOf(product).map((size) => ({
      title: `${size} / ${color}`,
      sku: `${skuBase}-${skuPart(size)}-${skuPart(color)}`,
      options: { Size: size, Color: color },
      prices: [{ amount: product.priceVnd, currency_code: "vnd" }],
    }))
  )
}

// Starting point for how each garment type prints. Real numbers come from the
// product's size chart and collar depth in the admin.
const NECK_DROP_CM: Record<ShirtType, { front: number; back: number }> = {
  tshirt: { front: 8, back: 2.5 },
  polo: { front: 9, back: 3 },
  hoodie: { front: 10, back: 4 },
  longsleeve: { front: 8, back: 2.5 },
  tote: { front: 0, back: 0 },
  other: { front: 0, back: 0 },
}

const TOTE_CM = { width: 35, height: 40 }

/** The ready-made mockups tshirt-render comes with (starter/sides.json there). All of them are T-shirts */
export const STARTER_MOCKUPS = {
  front: ["7c6af241e0a5", "53dd235298ff", "fb83cdf5934f", "9d2312a4206b", "bf241e81dc0c"],
  back: ["851a093a5b26", "284dfc59a374"],
}

export function buildPrintConfig(product: ProductDef): PrintConfigMeta {
  const { kids } = product
  const drop = kids ? { front: kids.neckFront, back: kids.neckBack } : NECK_DROP_CM[product.shirtType]
  const meta: PrintConfigMeta = {
    ...DEFAULT_PRINT_CONFIG_META,
    shirt_type: product.shirtType,
    neck_drop_front_cm: drop.front,
    neck_drop_back_cm: drop.back,
    colors: DEFAULT_PRINT_CONFIG_META.colors.filter((c) => colorsOf(product).includes(c.name)),
    ...(product.shirtType === "tote"
      ? { size_chart: sizesOf(product).map((size) => panelRow(size, TOTE_CM.width, TOTE_CM.height)) }
      : {}),
    ...(kids ? { size_chart: kids.chart } : {}),
    ...(product.shirtType === "tshirt" && !kids ? { mockups: STARTER_MOCKUPS } : {}),
  }
  return { ...meta, print: suggestPrintSetup(toGarmentMeasurements(meta)) }
}
