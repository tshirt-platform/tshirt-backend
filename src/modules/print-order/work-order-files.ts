import type { PrintMethod } from "@tshirt-platform/shared"
import { escapeHtml } from "./html"
import type { SpecPrint } from "./print-spec"

/** What happens to the garment, for someone who only knows the machines in the shop */
export const METHOD_TEXT: Record<PrintMethod, string> = {
  dtf: "In hình lên màng phim, rắc keo rồi ép nhiệt lên áo.",
  dtg: "Máy phun mực in thẳng lên vải.",
  screen: "Mỗi màu một khuôn lụa, kéo mực từng màu lên áo.",
  sublimation: "In hình lên giấy rồi ép nhiệt cho mực ngấm vào vải. Chỉ dùng cho vải polyester trắng hoặc sáng màu.",
  vinyl: "Cắt hình từ cuộn decal màu rồi ép nhiệt lên áo.",
}

type Kind = SpecPrint["files"][number]["kind"]
const KINDS: Kind[] = ["original", "artwork", "underbase", "plate", "cut", "composite"]

const TITLE: Record<Kind, string> = {
  original: "File gốc của khách",
  artwork: "Hình in",
  underbase: "Lót trắng",
  plate: "Khuôn từng màu",
  cut: "Đường cắt decal",
  composite: "Hình ghép đủ màu",
}

function purpose(kind: Kind, print: SpecPrint): string {
  switch (kind) {
    case "original":
      return "Chưa cắt sát hình, còn khoảng trống trong suốt xung quanh. Chỉ dùng khi đã hỏi rõ kích thước."
    case "artwork":
      return `Đưa file này vào phần mềm in. Đã cắt sát hình, nền trong suốt, đúng cỡ ở ${print.dpi} DPI.`
    case "underbase":
      return print.method === "screen"
        ? "Khuôn mực trắng, in trước các màu khác."
        : "Chỗ cần mực trắng nằm dưới lớp màu. Phần mềm in tự tạo lót trắng thì không cần file này."
    case "plate":
      return "Mỗi file chụp một khuôn, pha mực theo màu ghi bên cạnh."
    case "cut":
      return "Mỗi file cho một màu decal, đưa vào máy cắt."
    case "composite":
      return "Chỉ để xem và so màu, không dùng để in."
  }
}

const swatch = (hex: string) => `<i class="sw" style="background:${hex}"></i>${escapeHtml(hex.toUpperCase())} `

/** One row per kind, so a six-colour screen print takes no more room than a DTF one */
export function fileRows(print: SpecPrint): string {
  return KINDS.map((kind) => {
    const files = print.files.filter((f) => f.kind === kind)
    if (files.length === 0) return ""
    const names = files
      .map((f) => `<div class="file">${f.color_hex ? swatch(f.color_hex) : ""}<code>${escapeHtml(f.name)}</code></div>`)
      .join("")
    return `<tr><th>${TITLE[kind]}</th><td>${escapeHtml(purpose(kind, print))}<div class="files">${names}</div></td></tr>`
  }).join("")
}

/** Printing a mirrored file mirrored again is the costliest mistake here, so it is always spelled out */
export function mirrorText(print: SpecPrint, methodMirrors: boolean): string | null {
  if (!methodMirrors) return null
  return print.mirrored
    ? "File đã lật ngược (như soi gương) sẵn. Không lật thêm lần nữa."
    : "File chưa lật ngược. Phải lật (như soi gương) trước khi in."
}
