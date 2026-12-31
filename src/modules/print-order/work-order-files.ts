import type { PrintMethod } from "@tshirt-platform/shared"
import { escapeHtml } from "./html"
import type { SpecPrint } from "./print-spec"

/** What happens to the garment, for someone who only knows the machines in the shop */
export const METHOD_TEXT: Record<PrintMethod, string> = {
  dtf: "In hình lên màng phim, rắc keo rồi ép nhiệt lên vải.",
  dtg: "Máy phun mực in thẳng lên vải.",
  screen: "Mỗi màu một khuôn lụa, kéo mực từng màu lên vải.",
  sublimation: "In hình lên giấy rồi ép nhiệt cho mực ngấm vào vải. Chỉ dùng cho vải polyester trắng hoặc sáng màu.",
  vinyl: "Cắt hình từ cuộn decal màu rồi ép nhiệt lên vải.",
}

type SpecFile = SpecPrint["files"][number]
/** The renderer calls the PDF with all plates a composite too, but it is for the press and the picture is not */
type Row = SpecFile["kind"] | "plates_pdf"
const ROWS: Row[] = ["original", "artwork", "underbase", "plate", "plates_pdf", "cut", "composite"]
const rowOf = (file: SpecFile): Row => (file.kind === "composite" && file.name.endsWith(".pdf") ? "plates_pdf" : file.kind)

const TITLE: Record<Row, string> = {
  original: "File gốc của khách",
  artwork: "Hình in",
  underbase: "Lót trắng",
  plate: "Khuôn từng màu",
  plates_pdf: "PDF đủ khuôn",
  cut: "Đường cắt decal",
  composite: "Hình ghép đủ màu",
}

function purpose(row: Row, print: SpecPrint): string {
  switch (row) {
    case "original":
      return "Chưa cắt sát hình, còn khoảng trống trong suốt xung quanh. Chỉ dùng khi đã hỏi rõ kích thước."
    case "artwork":
      return "Đưa file này vào phần mềm in. Đã cắt sát hình, nền trong suốt, mở ra là đúng cỡ ghi ở trên."
    case "underbase":
      return print.method === "screen"
        ? "Khuôn mực trắng, in trước các màu khác. Chỗ đen là chỗ có mực."
        : "Chỗ đen trong file là chỗ in mực trắng nằm dưới lớp màu. Phần mềm in tự tạo lót trắng thì không cần file này."
    case "plate":
      return "Mỗi file chụp một khuôn, pha mực theo màu ghi bên cạnh, in từ trên xuống. Các màu nằm sát nhau, chưa chừa phần chồng mí."
        + " Mỗi cạnh file có thêm lề 1,2 cm chứa dấu canh khuôn, nên file lớn hơn cỡ hình ghi ở trên. Đừng thu nhỏ lại."
    case "plates_pdf":
      return "Gồm mọi khuôn ở trên, mỗi trang một khuôn, để in phim. In ở cỡ 100%, không co cho vừa giấy."
    case "cut":
      return "Mỗi file cho một màu decal, đưa vào máy cắt. Mở ra là đúng cỡ."
    case "composite":
      return "Chỉ để xem và so màu, không dùng để in."
  }
}

const swatch = (hex: string) => `<i class="sw" style="background:${hex}"></i>${escapeHtml(hex.toUpperCase())} `

/** One row per kind, so a six-colour screen print takes no more room than a DTF one */
export function fileRows(print: SpecPrint): string {
  return ROWS.map((row) => {
    const files = print.files.filter((f) => rowOf(f) === row)
    if (files.length === 0) return ""
    const names = files
      .map((f) => `<div class="file">${f.color_hex ? swatch(f.color_hex) : ""}<code>${escapeHtml(f.name)}</code></div>`)
      .join("")
    return `<tr><th>${TITLE[row]}</th><td>${escapeHtml(purpose(row, print))}<div class="files">${names}</div></td></tr>`
  }).join("")
}

/** Printing a mirrored file mirrored again is the costliest mistake here, so it is always spelled out */
export function mirrorText(print: SpecPrint, methodMirrors: boolean): string | null {
  if (!methodMirrors) return null
  if (print.mirrored && print.files.some((f) => f.kind === "cut")) {
    return "File cắt đã lật ngược (như soi gương) sẵn, không lật thêm. Hình ghép đủ màu để xem thì không lật."
  }
  return print.mirrored
    ? "File đã lật ngược (như soi gương) sẵn. Không lật thêm lần nữa."
    : "File chưa lật ngược. Phải lật (như soi gương) trước khi in."
}
