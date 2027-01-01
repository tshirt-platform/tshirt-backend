import { TEMPLATE_FONTS } from "../design-templates/lines"
import type { DesignSettings } from "./design"

/** What the editor offered before a shop could choose */
export const DESIGN_DEFAULTS: DesignSettings = {
  inks: [
    { name: "Trắng", hex: "#ffffff" },
    { name: "Đen", hex: "#141414" },
    { name: "Đỏ", hex: "#c8102e" },
    { name: "Cam", hex: "#f26b1d" },
    { name: "Vàng", hex: "#ffc917" },
    { name: "Xanh lá", hex: "#00a878" },
    { name: "Xanh dương", hex: "#1d4f91" },
    { name: "Hồng", hex: "#ff5fa8" },
  ],
  fonts: TEMPLATE_FONTS.map((id) => ({ id, name: id, on: true })),
  default_font: TEMPLATE_FONTS[0],
  product_id: null,
  home_colors: 7,
}

/** All fonts there are: those the shop has put in order, then any the store has learned since, switched off */
export const everyFont = (fonts: DesignSettings["fonts"]): DesignSettings["fonts"] => [
  ...fonts,
  ...TEMPLATE_FONTS.filter((id) => !fonts.some((f) => f.id === id)).map((id) => ({ id, name: id, on: false })),
]
