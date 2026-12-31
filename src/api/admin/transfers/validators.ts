import { z } from "zod"
import { isBank } from "../../../lib/transfer/banks"
import { PREFIX_PATTERN } from "../../../lib/transfer/code"
import { missingForTransfers, type PaymentSettings } from "../../../lib/transfer/settings"

const text = (label: string, max: number) =>
  z.string({ required_error: `Thiếu ${label}.`, invalid_type_error: `${label} không hợp lệ.` }).trim().max(max, `${label} dài tối đa ${max} ký tự.`)
const account = (label: string) => text(label, 30).transform((v) => v.replace(/[\s.-]/g, "").toUpperCase())
  .refine((v) => /^[A-Z0-9]*$/.test(v), `${label} chỉ gồm chữ và số.`)
const flag = z.boolean({ required_error: "Thiếu cách thanh toán.", invalid_type_error: "Cách thanh toán không hợp lệ." })
const percentError = "Phần trăm đặt cọc phải là số nguyên từ 10 đến 90."

/** A new key replaces the old one, null removes it, and leaving it out keeps it */
const secret = (label: string, min: number) => text(label, 500)
  .refine((v) => v.length >= min, `${label} cần ít nhất ${min} ký tự.`)
  .refine((v) => /^[\x21-\x7e]+$/.test(v), `${label} không được có dấu cách hay chữ có dấu.`)
  .nullable().optional()

export const settingsSchema = z.object({
  cod: flag, deposit: flag, full: flag,
  percent: z.number({ required_error: percentError, invalid_type_error: percentError }).int(percentError).min(10, percentError).max(90, percentError),
  bank: text("ngân hàng", 40).refine((v) => v === "" || isBank(v), "Hãy chọn ngân hàng trong danh sách."),
  account_number: account("Số tài khoản"),
  account_holder: text("Tên chủ tài khoản", 100),
  virtual_account: account("Số tài khoản ảo"),
  // SePay and the QR code both need a memo in plain capitals
  memo_words: text("Chữ cố định", 25).transform((v) => v.toUpperCase().replace(/\s+/g, " "))
    .refine((v) => /^[A-Z0-9 ]*$/.test(v), "Chữ cố định chỉ gồm chữ không dấu, số và dấu cách."),
  code_prefix: text("Tiền tố", 5).transform((v) => v.toUpperCase())
    .refine((v) => PREFIX_PATTERN.test(v), "Tiền tố gồm 2 đến 5 chữ cái không dấu, ví dụ DH."),
  webhook_key: secret("Khoá webhook", 16),
  api_token: secret("API Token", 10),
})

/** Switching everything off, or on without the account filled in, would leave customers with no way to pay */
export function refuseSettings(settings: PaymentSettings, hasWebhookKey: boolean): string | null {
  if (!settings.cod && !settings.deposit && !settings.full) return "Phải bật ít nhất một cách thanh toán."
  if (!settings.deposit && !settings.full) return null
  const missing = missingForTransfers(settings, hasWebhookKey)
  return missing.length > 0 ? `Muốn bật chuyển khoản thì cần điền thêm: ${missing.join(", ")}.` : null
}

export const listSchema = z.object({
  filter: z.enum(["open", "matched", "all"]).default("open"),
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const handleSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("assign"), order: z.string().trim().min(1, "Nhập số đơn.").max(64) }),
  z.object({ action: z.literal("set_aside") }),
  z.object({ action: z.literal("same_money") }),
  z.object({ action: z.literal("more_money") }),
], { errorMap: () => ({ message: "Thao tác không hợp lệ." }) })
