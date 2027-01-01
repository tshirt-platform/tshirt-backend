/** Fonts for headings, by the id the store knows them under (src/lib/site/fonts.ts there). All of them have Vietnamese letters */
export const HEADING_FONTS = [
  { id: "big-shoulders", label: "Big Shoulders", note: "Cao, hẹp, đậm", weight: 850 },
  { id: "oswald", label: "Oswald", note: "Hẹp, gọn", weight: 700 },
  { id: "be-vietnam-pro", label: "Be Vietnam Pro", note: "Giống chữ thường trong trang", weight: 800 },
  { id: "baloo-2", label: "Baloo 2", note: "Tròn, vui", weight: 800 },
  { id: "playfair-display", label: "Playfair Display", note: "Có chân, trang trọng", weight: 800 },
  { id: "bungee", label: "Bungee", note: "Biển hiệu, rất dày", weight: 400 },
  { id: "lobster", label: "Lobster", note: "Chữ viết tay", weight: 400 },
] as const

export const DEFAULT_FONT = "big-shoulders"
