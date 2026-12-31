import { StatusBadge } from "@medusajs/ui"
import type { PrintJobStatus } from "@tshirt-platform/shared"
import { STATUS_LABEL } from "../../../lib/print-board/labels"

const COLOR = {
  pending: "orange",
  proof_approved: "blue",
  processing: "purple",
  shipped: "blue",
  delivered: "green",
  cancelled: "grey",
} as const satisfies Record<PrintJobStatus, string>

export const PrintStatus = ({ status }: { status: PrintJobStatus }) => (
  <StatusBadge color={COLOR[status]} className="whitespace-nowrap">{STATUS_LABEL[status]}</StatusBadge>
)
