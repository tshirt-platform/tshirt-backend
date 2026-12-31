import type { DesignSide, ShirtType } from "@tshirt-platform/shared"

export const SHIRT_TYPE_LABEL: Record<ShirtType, string> = {
  tshirt: "Áo thun",
  longsleeve: "Áo dài tay",
  polo: "Áo polo",
  hoodie: "Áo hoodie",
  tote: "Túi vải",
  other: "Khác: tạp dề, khăn, vỏ gối…",
}

/** For products whose configuration does not say; the storefront guesses the same way */
export function inferShirtType(handle: string | null | undefined): ShirtType {
  const h = (handle ?? "").toLowerCase()
  if (h.includes("hoodie")) return "hoodie"
  if (h.includes("polo")) return "polo"
  if (h.includes("tote") || h.includes("tui-vai")) return "tote"
  if (h.includes("longsleeve") || h.includes("long-sleeve") || h.includes("dai-tay")) return "longsleeve"
  return "tshirt"
}

export type GarmentWords = {
  /** The thing itself: "thân áo rộng 48 cm" */
  body: string
  /** What the frame's height is measured from */
  edge: string
  bottom: string
}

const SHIRT: GarmentWords = { body: "thân áo", edge: "cổ áo", bottom: "gấu áo" }
const WORDS: Partial<Record<ShirtType, GarmentWords>> = {
  tote: { body: "mặt túi", edge: "mép trên túi", bottom: "đáy túi" },
  other: { body: "tấm vải", edge: "mép trên", bottom: "mép dưới" },
}

export const garmentWords = (type: ShirtType | undefined): GarmentWords => WORDS[type ?? "tshirt"] ?? SHIRT

/** Left and right swap between the picture and the wearer, which is where shops and customers misunderstand each other */
export function offsetText(offsetMm: number, side: DesignSide, worn: boolean): string {
  if (offsetMm === 0) return "Chính giữa"
  const right = offsetMm > 0
  const picture = `Lệch sang ${right ? "phải" : "trái"} hình`
  if (!worn) return picture
  const wearerLeft = side === "front" ? right : !right
  return `${picture}, bên ${wearerLeft ? "trái" : "phải"} người mặc`
}
