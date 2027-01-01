/** Fonts for headings, by the id the store knows them under. All of them have Vietnamese letters */
export const HEADING_FONTS = [
  { id: "big-shoulders", label: "Big Shoulders", note: "Cao, hẹp, đậm (đang dùng từ đầu)", family: "Big Shoulders" },
  { id: "anton", label: "Anton", note: "Hẹp, rất đậm", family: "Anton" },
  { id: "oswald", label: "Oswald", note: "Hẹp, gọn", family: "Oswald" },
  { id: "barlow-condensed", label: "Barlow Condensed", note: "Hẹp, hiện đại", family: "Barlow Condensed" },
  { id: "be-vietnam-pro", label: "Be Vietnam Pro", note: "Giống chữ thường trong trang", family: "Be Vietnam Pro" },
  { id: "montserrat", label: "Montserrat", note: "Rộng, tròn", family: "Montserrat" },
  { id: "baloo-2", label: "Baloo 2", note: "Mềm, vui", family: "Baloo 2" },
  { id: "playfair-display", label: "Playfair Display", note: "Có chân, trang trọng", family: "Playfair Display" },
] as const

export const DEFAULT_FONT = "big-shoulders"
