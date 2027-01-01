import { z } from "zod"
import { providerOf } from "../../../lib/ai-pictures/providers"
import { MAX_PER_REQUEST } from "../../../lib/ai-pictures/settings"

const count = (label: string, max: number) => {
  const error = `${label} phải là số nguyên từ 1 đến ${max}.`
  return z.number({ required_error: error, invalid_type_error: error }).int(error).min(1, error).max(max, error)
}

/** A new key replaces the old one, null removes it, and leaving it out keeps it */
const key = z.string({ invalid_type_error: "Khoá không hợp lệ." }).trim()
  .min(10, "Khoá cần ít nhất 10 ký tự.").max(500, "Khoá dài tối đa 500 ký tự.")
  .regex(/^[\x21-\x7e]+$/, "Khoá không được có dấu cách hay chữ có dấu.")
const provider = z.string({ required_error: "Hãy chọn dịch vụ." }).refine((v) => providerOf(v) !== null, "Hãy chọn dịch vụ trong danh sách.")

export const settingsSchema = z.object({
  enabled: z.boolean({ required_error: "Thiếu trạng thái bật tắt." }),
  provider,
  quality: z.string({ required_error: "Hãy chọn cỡ ảnh." }),
  per_request: count("Số ảnh mỗi lần", MAX_PER_REQUEST),
  shop_daily: count("Số ảnh mỗi ngày", 10_000),
  customer_daily: count("Số lần mỗi khách", 100),
  key: key.nullable().optional(),
  bot_site_key: z.string().trim().max(100, "Site key quá dài.").regex(/^[\w-]*$/, "Site key không hợp lệ.").default(""),
  /** Like `key`: a new one, null to remove it, left out to keep it */
  bot_secret: key.nullable().optional(),
}).superRefine((v, ctx) => {
  if (!providerOf(v.provider)?.qualities.some((q) => q.id === v.quality)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["quality"], message: "Hãy chọn cỡ ảnh trong danh sách." })
  }
  if (v.shop_daily < v.per_request) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["shop_daily"], message: "Số ảnh mỗi ngày không được nhỏ hơn số ảnh mỗi lần." })
  }
})

export const checkSchema = z.object({ provider, key: key.optional() })
