import { z } from "zod"
import { PRINT_JOB_STATUSES } from "@tshirt-platform/shared"

const status = z.enum(PRINT_JOB_STATUSES, { errorMap: () => ({ message: "Trạng thái không hợp lệ." }) })
const pageError = { message: "Số trang không hợp lệ." }

export const boardQuerySchema = z.object({
  status: z.enum(["waiting_payment", "to_return", ...PRINT_JOB_STATUSES], { errorMap: () => ({ message: "Trạng thái không hợp lệ." }) }).optional(),
  q: z.string({ invalid_type_error: "Từ khoá không hợp lệ." }).trim().max(100, "Từ khoá dài tối đa 100 ký tự.").optional(),
  offset: z.coerce.number(pageError).int(pageError).min(0, pageError).default(0),
  limit: z.coerce.number(pageError).int(pageError).min(1, pageError).max(100, pageError).default(20),
})

const trackingNumber = z
  .string({ required_error: "Thiếu mã vận đơn.", invalid_type_error: "Mã vận đơn không hợp lệ." })
  .trim()
  .max(64, "Mã vận đơn dài tối đa 64 ký tự.")

export const moveOrderSchema = z.object({
  status,
  tracking_number: trackingNumber.optional(),
  notes: z.string({ invalid_type_error: "Ghi chú không hợp lệ." }).trim().max(1000, "Ghi chú dài tối đa 1000 ký tự.").optional(),
})

// Required even when empty, so a request that forgot it cannot clear a number
export const trackingSchema = z.object({ tracking_number: trackingNumber })

export const firstMessage = (error: z.ZodError): string => error.issues[0]?.message ?? "Dữ liệu không hợp lệ."

const moneyError = { message: "Số tiền không hợp lệ." }
const money = z.number({ required_error: "Thiếu số tiền.", invalid_type_error: moneyError.message }).int(moneyError).min(1, moneyError)
const why = z
  .string({ required_error: "Ghi rõ đã kiểm tra tiền ở đâu.", invalid_type_error: "Ghi chú không hợp lệ." })
  .trim().min(3, "Ghi rõ đã kiểm tra tiền ở đâu.").max(500, "Ghi chú dài tối đa 500 ký tự.")

export const paymentSchema = z.discriminatedUnion("action", [
  /** `total`: everything received for the order so far */
  z.object({ action: z.literal("received"), total: money, note: why }),
  z.object({ action: z.literal("returned"), amount: money, note: why }),
], { errorMap: (issue, ctx) => ({ message: issue.code === "invalid_union_discriminator" ? "Thao tác không hợp lệ." : ctx.defaultError }) })
