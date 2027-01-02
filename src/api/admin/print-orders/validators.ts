import { z } from "zod"
import { isPrintMethod, PRINT_JOB_STATUSES, PRINT_METHOD_IDS, type PrintMethod } from "@tshirt-platform/shared"

export const printOrderQuerySchema = z.object({
  status: z.enum(PRINT_JOB_STATUSES).optional(),
  order_id: z.string().optional(),
  offset: z.coerce.number().min(0).default(0),
  limit: z.coerce.number().min(1).max(100).default(20),
})

export const updatePrintJobSchema = z.object({
  status: z.enum(PRINT_JOB_STATUSES),
  tracking_number: z.string().optional(),
  notes: z.string().optional(),
})

export const packageQuerySchema = z.object({
  method: z
    .custom<PrintMethod>(isPrintMethod, { message: `Kiểu in không hợp lệ. Chọn một trong: ${PRINT_METHOD_IDS.join(", ")}.` })
    .optional(),
  together: z.literal("1").optional(),
})

export type PrintOrderQuery = z.infer<typeof printOrderQuerySchema>
export type UpdatePrintJobBody = z.infer<typeof updatePrintJobSchema>
