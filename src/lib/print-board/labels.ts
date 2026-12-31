import type { PrintMethod } from "@tshirt-platform/shared"
import type { BoardStatus } from "./board"

// Shared by the API messages and the admin page, so both name a step the same way
export const STATUS_LABEL: Record<BoardStatus, string> = {
  waiting_payment: "Chờ chuyển khoản",
  pending: "Chờ duyệt bản in",
  proof_approved: "Chờ in",
  processing: "Đang in",
  shipped: "Đang giao",
  delivered: "Đã giao",
  cancelled: "Đã huỷ",
}

export const TO_RETURN_LABEL = "Cần trả lại tiền"

/** Short names, also on the work order, so the shop and the admin say the same */
export const METHOD_LABEL: Record<PrintMethod, string> = {
  dtf: "In DTF",
  dtg: "In DTG",
  screen: "In lụa",
  sublimation: "In chuyển nhiệt",
  vinyl: "Decal nhiệt",
}
