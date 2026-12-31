import type { DesignTemplateData } from "../../modules/design-template/service"
import type { TemplateLine } from "./lines"

const [CREAM, NIGHT, PINK, SUN, RED] = ["#F6EAD2", "#141414", "#FF5FA8", "#FFC917", "#E4372B"]

type Starter = DesignTemplateData & { id: string }

const base = { is_visible: true, product_types: [], product_ids: [] }

const lettering = (id: string, name: string, cloth: string, lines: TemplateLine[]): Starter => ({
  ...base,
  id,
  name,
  cloth,
  kind: "text",
  lines: lines as unknown as Record<string, unknown>,
  picture_key: null,
  picture_width: null,
  picture_height: null,
  thumb_key: `starter/${id}-thumb.webp`,
})

const picture = (id: string, name: string, cloth: string, width: number, height: number): Starter => ({
  ...base,
  id,
  name,
  cloth,
  kind: "picture",
  lines: null,
  picture_key: `starter/${id}.webp`,
  picture_width: width,
  picture_height: height,
  thumb_key: `starter/${id}-thumb.webp`,
})

/** What a new shop starts with. The ids were in the store's own links before templates had a table */
export const STARTERS: Starter[] = [
  lettering("team", "Áo đội", "Đỏ", [
    { text: "12A", font: "Áp phích", color: "ink", outline: "paper", block: SUN, width: 430, y: 452 },
    { text: "ĐỘI BÓNG", font: "Áp phích", color: "ink", curve: 42, spacing: 40, width: 690, y: 200 },
    { text: "MÙA GIẢI 2026", font: "Áp phích", color: NIGHT, band: SUN, spacing: 110, width: 480, y: 660 },
  ]),
  lettering("name-number", "Tên và số", "Xanh dương", [
    { text: "MINH", font: "Khuôn", color: "ink", curve: 26, spacing: 90, width: 540, y: 165 },
    { text: "07", font: "Khuôn", color: "ink", outline: "paper", block: RED, width: 560, y: 440 },
  ]),
  lettering("group", "Nhóm bạn", "Đen", [
    { text: "CHI NHÁNH QUẬN 3", font: "Áp phích", color: NIGHT, band: PINK, curve: 12, spacing: 110, width: 640, y: 384, angle: -7, worn: true },
    { text: "Hội ăn khuya", font: "Bảng hiệu", color: CREAM, outline: NIGHT, block: PINK, width: 740, y: 235, angle: -7, worn: true },
  ]),
  lettering("shout", "Nói to", "Xanh lá", [
    { text: "ĐANG", font: "Khối", color: SUN, outline: NIGHT, block: RED, width: 500, y: 175 },
    { text: "BẬN", font: "Khối", color: SUN, outline: NIGHT, block: RED, width: 500, y: 378 },
    { text: "NGỦ", font: "Khối", color: SUN, outline: NIGHT, block: RED, width: 500, y: 618 },
  ]),
  picture("t5", "Gấu graffiti", "Trắng", 2082, 2400),
  picture("t4", "Gấu Bear Brand", "Kem", 2314, 2400),
  picture("t1", "Thỏ bông", "Vàng", 724, 724),
]
