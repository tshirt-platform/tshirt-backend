import { StatusBadge } from "@medusajs/ui"
import type { BoardStatus } from "../../../lib/print-board/board"
import { STATUS_LABEL } from "../../../lib/print-board/labels"

const COLOR = {
  waiting_payment: "red",
  pending: "orange",
  proof_approved: "blue",
  processing: "purple",
  shipped: "blue",
  delivered: "green",
  cancelled: "grey",
} as const satisfies Record<BoardStatus, string>

export const PrintStatus = ({ status }: { status: BoardStatus }) => (
  <StatusBadge color={COLOR[status]} className="whitespace-nowrap">{STATUS_LABEL[status]}</StatusBadge>
)
