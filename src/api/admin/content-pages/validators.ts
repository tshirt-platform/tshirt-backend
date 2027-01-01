import { z } from "zod"
import { flag, markdown, words } from "../../../lib/site/fields"
import { MAX_PAGES } from "../../../modules/content-page/service"

const fields = z.object({
  title: words("tiêu đề trang", 120, { required: true }),
  slug: words("đường dẫn", 80, { required: true }).refine((v) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v), "Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang, ví dụ doi-tra."),
  body: markdown("nội dung", 50_000),
  published: flag("hiện hoặc nháp"),
  in_footer: flag("hiện ở cuối trang"),
  seo_title: words("tiêu đề trên Google", 120),
  seo_description: words("mô tả trên Google", 300),
})

export const createPageSchema = fields.strict("Trang có trường lạ.")
/** `version` is the one the change was made from: someone else's save in between is then noticed */
export const updatePageSchema = fields
  .partial()
  .extend({ version: z.string({ required_error: "Thiếu phiên bản đang sửa.", invalid_type_error: "Phiên bản không hợp lệ." }).max(40) })
  .strict("Trang có trường lạ.")

export const pageOrderSchema = z
  .object({ ids: z.array(z.string().regex(/^[\w-]{1,64}$/, "Mã trang không hợp lệ."), { required_error: "Thiếu thứ tự trang." }).min(1, "Thiếu thứ tự trang.").max(MAX_PAGES) })
  .strict("Có trường lạ.")
