import type { PrintJobStatus } from "@tshirt-platform/shared"

// Shared by the API messages and the admin page, so both name a step the same way
export const STATUS_LABEL: Record<PrintJobStatus, string> = {
  pending: "Chờ duyệt bản in",
  proof_approved: "Chờ in",
  processing: "Đang in",
  shipped: "Đang giao",
  delivered: "Đã giao",
  cancelled: "Đã huỷ",
}
