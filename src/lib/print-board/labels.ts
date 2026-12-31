import type { PrintJobStatus, PrintMethod } from "@tshirt-platform/shared"

// Shared by the API messages and the admin page, so both name a step the same way
export const STATUS_LABEL: Record<PrintJobStatus, string> = {
  pending: "Chờ duyệt bản in",
  proof_approved: "Chờ in",
  processing: "Đang in",
  shipped: "Đang giao",
  delivered: "Đã giao",
  cancelled: "Đã huỷ",
}

/** Short names, also on the work order, so the shop and the admin say the same */
export const METHOD_LABEL: Record<PrintMethod, string> = {
  dtf: "In DTF",
  dtg: "In DTG",
  screen: "In lụa",
  sublimation: "In chuyển nhiệt",
  vinyl: "Decal nhiệt",
}
