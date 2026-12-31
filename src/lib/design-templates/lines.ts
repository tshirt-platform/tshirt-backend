import { z } from "zod"

/** Labels of DESIGN_FONTS in tshirt-store (lib/canvas/fonts.ts). A new font has to be added on both sides */
export const TEMPLATE_FONTS = [
  "Áp phích", "Cao", "Gọn", "Tròn", "Khối", "Khuôn", "Cổ điển", "Bảng hiệu", "Cọ", "Viết tay",
] as const

export const MAX_LINES = 8
export const MAX_LINE_LENGTH = 60

/** Smallest and largest value of every number. Lengths are scene units: the print area is 800 wide */
export const LINE_RANGES = {
  width: [60, 800],
  y: [40, 800],
  x: [-360, 360],
  maxHeight: [20, 800],
  curve: [-100, 100],
  spacing: [0, 300],
  angle: [-90, 90],
} as const

const range = (field: keyof typeof LINE_RANGES, name: string) => {
  const [min, max] = LINE_RANGES[field]
  const message = `${name} phải từ ${min} đến ${max}.`
  return z.number({ invalid_type_error: message, required_error: `Thiếu ${name.toLowerCase()}.` }).finite(message).min(min, message).max(max, message)
}

/** "ink" is white on dark cloth and black on light cloth, "paper" the other way round */
const color = (name: string) =>
  z.string({ required_error: `Thiếu ${name}.`, invalid_type_error: `${name} không hợp lệ.` })
    .regex(/^(ink|paper|#[0-9a-fA-F]{6})$/, `${name} không hợp lệ.`)

/** The store draws these as they are, so nothing unknown gets through */
export const templateLineSchema = z
  .object({
    text: z
      .string({ required_error: "Thiếu chữ.", invalid_type_error: "Chữ không hợp lệ." })
      .trim()
      .min(1, "Có dòng chưa có chữ.")
      .max(MAX_LINE_LENGTH, `Mỗi dòng dài tối đa ${MAX_LINE_LENGTH} ký tự.`)
      .regex(/^[^\p{Cc}\u2028\u2029]*$/u, "Chữ có ký tự lạ."),
    font: z.enum(TEMPLATE_FONTS, { errorMap: () => ({ message: "Phông chữ không có trong danh sách." }) }),
    color: color("Màu chữ"),
    outline: color("Màu viền").optional(),
    block: color("Màu bóng").optional(),
    band: color("Màu dải nền").optional(),
    curve: range("curve", "Độ uốn").optional(),
    spacing: range("spacing", "Giãn chữ").optional(),
    worn: z.boolean({ invalid_type_error: "Vết xước không hợp lệ." }).optional(),
    width: range("width", "Bề rộng"),
    /** The middle of the line */
    y: range("y", "Vị trí dọc"),
    /** How far right of the middle */
    x: range("x", "Vị trí ngang").optional(),
    /** Short words are not blown up past this height */
    maxHeight: range("maxHeight", "Chiều cao").optional(),
    angle: range("angle", "Góc xoay").optional(),
  })
  .strict("Dòng chữ có trường lạ.")

export type TemplateLine = z.infer<typeof templateLineSchema>

export const templateLinesSchema = z
  .array(templateLineSchema, { invalid_type_error: "Danh sách dòng chữ không hợp lệ.", required_error: "Mẫu chữ cần ít nhất một dòng." })
  .min(1, "Mẫu chữ cần ít nhất một dòng.")
  .max(MAX_LINES, `Mẫu có tối đa ${MAX_LINES} dòng.`)
