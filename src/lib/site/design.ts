import { z } from "zod"
import { TEMPLATE_FONTS } from "../design-templates/lines"
import { color, flag, whole, words } from "./fields"
import { MAX_HOME_COLORS, MAX_INKS } from "./limits"

const ink = z.object({ name: words("tên màu chữ", 30, { required: true }), hex: color("màu chữ") })

/** `id` is what templates and the store know a font by, and never changes. Customers read `name` */
const font = z.object({
  id: z.enum(TEMPLATE_FONTS, { errorMap: () => ({ message: "Phông chữ không có trong danh sách." }) }),
  name: words("tên phông chữ", 30, { required: true }),
  on: flag("phông chữ"),
})

const once = (list: string[]) => new Set(list).size === list.length

/**
 * What customers are offered while they design. Only an offer: designs and templates carry their own colours and fonts,
 * so nothing that was saved changes when one is taken off the list.
 */
export const designSchema = z
  .object({
    inks: z
      .array(ink, { required_error: "Thiếu danh sách màu chữ.", invalid_type_error: "Danh sách màu chữ không hợp lệ." })
      .min(1, "Cần ít nhất một màu chữ.")
      .max(MAX_INKS, `Có tối đa ${MAX_INKS} màu chữ.`)
      .refine((list) => once(list.map((i) => i.hex)), "Có hai màu chữ trùng mã màu.")
      .refine((list) => once(list.map((i) => i.name.toLowerCase())), "Có hai màu chữ trùng tên."),
    fonts: z
      .array(font, { required_error: "Thiếu danh sách phông chữ.", invalid_type_error: "Danh sách phông chữ không hợp lệ." })
      .max(TEMPLATE_FONTS.length, "Có phông chữ bị lặp.")
      .refine((list) => once(list.map((f) => f.id)), "Có phông chữ bị lặp.")
      .refine((list) => list.some((f) => f.on), "Cần bật ít nhất một phông chữ."),
    default_font: z.string({ required_error: "Hãy chọn phông mặc định.", invalid_type_error: "Hãy chọn phông mặc định." }),
    /** The T-shirt of the home page; null lets the store choose */
    product_id: z.string({ required_error: "Thiếu áo trên trang chủ.", invalid_type_error: "Áo trên trang chủ không hợp lệ." }).regex(/^prod_\w{1,60}$/, "Áo trên trang chủ không hợp lệ.").nullable(),
    home_colors: whole("Số màu vải trên trang chủ", 1, MAX_HOME_COLORS),
  })
  .refine((d) => d.fonts.some((f) => f.on && f.id === d.default_font), { message: "Phông mặc định phải là một phông đang bật.", path: ["default_font"] })

export type DesignSettings = z.infer<typeof designSchema>
