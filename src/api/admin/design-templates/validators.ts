import { z } from "zod"
import { SHIRT_TYPES } from "@tshirt-platform/shared"
import { isUploadKey } from "../../../lib/design-templates/files"
import { templateLinesSchema } from "../../../lib/design-templates/lines"
import { MAX_TEMPLATES } from "../../../modules/design-template/service"

const label = (name: string) =>
  z.string({ required_error: `Thiếu ${name}.`, invalid_type_error: `${name} không hợp lệ.` }).trim().min(1, `Thiếu ${name}.`).max(60, `${name} dài tối đa 60 ký tự.`)
const id = z.string({ required_error: "Thiếu mã.", invalid_type_error: "Mã không hợp lệ." }).regex(/^[\w-]{1,64}$/, "Mã không hợp lệ.")
const fileKey = z.string({ invalid_type_error: "Ảnh không hợp lệ." }).refine(isUploadKey, "Ảnh không hợp lệ.")

const fields = z.object({
  name: label("tên mẫu"),
  cloth: label("màu vải"),
  is_visible: z.boolean({ invalid_type_error: "Trạng thái hiện hoặc ẩn không hợp lệ.", required_error: "Thiếu trạng thái hiện hoặc ẩn." }),
  product_types: z.array(z.enum(SHIRT_TYPES, { errorMap: () => ({ message: "Loại sản phẩm không hợp lệ." }) })).max(SHIRT_TYPES.length),
  product_ids: z.array(id).max(200, "Chọn tối đa 200 sản phẩm."),
  lines: templateLinesSchema.optional(),
  picture_key: fileKey.optional(),
  /** Null when no small picture could be made */
  thumb_key: fileKey.nullable().optional(),
})

export const createTemplateSchema = fields
  .extend({
    kind: z.enum(["text", "picture"], { errorMap: () => ({ message: "Loại mẫu không hợp lệ." }) }),
    /** The template this one was made from. It lends its picture, and the new one is listed after it */
    copy_of: id.optional(),
  })
  .strict("Mẫu có trường lạ.")

export const updateTemplateSchema = fields.partial().strict("Mẫu có trường lạ.")
export type TemplateFields = z.infer<typeof updateTemplateSchema>

export const orderSchema = z.object({ ids: z.array(id, { required_error: "Thiếu thứ tự mẫu." }).min(1).max(MAX_TEMPLATES) }).strict()
