import {
  PRINT_DPI_RANGE,
  type PrintFrame,
  type PrintMethod,
  type PrintSetup,
  type PrintSetupProblem,
  type ShirtType,
} from "@tshirt-platform/shared"
import { MIN_FRAME_MM } from "./print-frames"
import { garmentWords } from "./shirt-type"

export const formatNumber = (v: number): string => String(Math.round(v * 100) / 100).replace(".", ",")
export const cm = (mm: number): string => formatNumber(mm / 10)

export const METHOD_TEXT: Record<PrintMethod, { name: string; when: string }> = {
  dtf: { name: "DTF (in phim ép nhiệt)", when: "In hình lên phim rồi ép vào vải. Hợp với hầu hết loại vải, mọi màu vải, đặt từ 1 cái." },
  dtg: { name: "DTG (in thẳng lên vải)", when: "Máy phun mực thẳng lên vải nên hình mềm, thoáng. Chỉ đẹp trên vải cotton, đặt từ 1 cái." },
  screen: { name: "In lụa", when: "Mỗi màu mực làm một khuôn. Rẻ và bền khi in nhiều cái cùng một hình ít màu, không hợp với ảnh chụp." },
  sublimation: { name: "In chuyển nhiệt", when: "Mực ngấm vào sợi vải nên không bong. Chỉ dùng cho vải polyester màu sáng, như áo thể thao." },
  vinyl: { name: "Decal nhiệt (cắt chữ, cắt hình)", when: "Cắt miếng decal một màu rồi ép lên. Hợp với tên, số áo và logo đơn giản, không in được ảnh." },
}

/** The short name, for lists and sentences */
export const methodName = (m: PrintMethod): string => METHOD_TEXT[m].name.replace(/ \(.*/, "")

/** What goes wrong with this method on this product, whatever the frame */
export function methodWarnings(method: PrintMethod, darkColors: string[]): string[] {
  const dark = darkColors.length > 0 ? ` Sản phẩm đang có vải tối: ${darkColors.join(", ")}.` : ""
  if (method === "sublimation") {
    return [
      "Vải cotton sẽ phai gần hết hình sau vài lần giặt: vải phải là polyester (từ 65% trở lên).",
      `Mực trong suốt và không có màu trắng, nên vải tối không lên hình.${dark}`,
    ]
  }
  if (method === "dtg") return ["Vải nhiều polyester sẽ lên màu nhạt. Hãy hỏi xưởng trước khi chọn kiểu này cho áo thể thao."]
  return []
}

export type FieldErrors = Partial<Record<"width" | "height" | "top" | "offset", string>> & { side?: string }

/** The largest resolution at which this frame's file is still small enough, in tens */
const dpiFor = (frame: PrintFrame, megapixels: number): number =>
  Math.floor((Math.sqrt((megapixels * 1e6) / (frame.width_mm * frame.height_mm)) * 25.4) / 10) * 10

/** What is wrong with one side's frame, each message under the number that has to change */
export function frameErrors(frame: PrintFrame, problems: PrintSetupProblem[], size: string, type: ShirtType | undefined): FieldErrors {
  const words = garmentWords(type)
  const errors: FieldErrors = {}
  for (const { code, limit } of problems) {
    const most = limit ?? 0
    if (code === "too_wide") errors.width = `Rộng hơn ${words.body} (${size}). Tối đa ${cm(most)} cm.`
    if (code === "off_garment") errors.offset = `Khung lòi ra ngoài ${words.body} (${size}). Lệch tối đa ${cm(most)} cm, hoặc thu hẹp khung.`
    if (code === "too_low" && most >= MIN_FRAME_MM) errors.height = `Khung dài quá ${words.bottom} (${size}). Cao tối đa ${cm(most)} cm, hoặc kéo khung lên.`
    if (code === "too_low" && most < MIN_FRAME_MM) errors.top = `Khung nằm sát hoặc quá ${words.bottom} (${size}). Hãy kéo khung lên.`
    if (code === "too_many_pixels") {
      const dpi = dpiFor(frame, most)
      errors.side =
        "File in của khung này lớn quá, điện thoại của khách không xử lý nổi. " +
        (dpi >= PRINT_DPI_RANGE.min ? `Hãy hạ độ nét file in xuống ${dpi} DPI hoặc thu nhỏ khung.` : "Hãy thu nhỏ khung.")
    }
  }
  if (frame.width_mm < MIN_FRAME_MM) errors.width = "Khung rộng ít nhất 2 cm."
  if (frame.height_mm < MIN_FRAME_MM) errors.height = "Khung cao ít nhất 2 cm."
  if (frame.top_mm < 0) errors.top = "Không được nhỏ hơn 0."
  return errors
}

/** More than this is a typing mistake, and the renderer refuses it */
const MAX_LINE_MM = 20

export type QualityErrors = Partial<Record<"dpi" | "min_image_dpi" | "min_line_mm" | "max_colors", string>>

export function qualityErrors(s: PrintSetup): QualityErrors {
  const { min, max } = PRINT_DPI_RANGE
  return {
    ...(s.dpi < min || s.dpi > max ? { dpi: `Từ ${min} đến ${max}.` } : {}),
    ...(!(s.min_image_dpi > 0 && s.min_image_dpi <= max) ? { min_image_dpi: `Từ 1 đến ${max}.` } : {}),
    ...(!(s.min_line_mm >= 0 && s.min_line_mm <= MAX_LINE_MM) ? { min_line_mm: `Từ 0 đến ${MAX_LINE_MM}.` } : {}),
    ...(s.max_colors !== null && !(Number.isInteger(s.max_colors) && s.max_colors >= 1 && s.max_colors <= 100) ? { max_colors: "Phải là số nguyên từ 1 đến 100." } : {}),
  }
}
