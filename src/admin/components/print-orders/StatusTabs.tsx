import { clx } from "@medusajs/ui"
import { PRINT_JOB_STATUSES } from "@tshirt-platform/shared"
import { STATUS_LABEL, TO_RETURN_LABEL } from "../../../lib/print-board/labels"
import type { BoardPage } from "../../lib/print-board"

type Props = { value: string; counts?: BoardPage["counts"]; onChange: (status: string) => void }

const TABS = [
  { status: "", key: "all", label: "Tất cả" } as const,
  { status: "waiting_payment", key: "waiting_payment", label: STATUS_LABEL.waiting_payment } as const,
  ...PRINT_JOB_STATUSES.map((s) => ({ status: s, key: s, label: STATUS_LABEL[s] })),
  { status: "to_return", key: "to_return", label: TO_RETURN_LABEL } as const,
]

export const StatusTabs = ({ value, counts, onChange }: Props) => (
  <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-1">
    {TABS.map(({ status, key, label }) => (
      <button
        key={key}
        type="button"
        aria-pressed={value === status}
        onClick={() => onChange(status)}
        className={clx(
          "txt-compact-small-plus focus-visible:shadow-borders-focus rounded-full px-3 py-1.5 outline-none",
          value === status
            ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest"
            : "text-ui-fg-subtle hover:bg-ui-bg-base-hover"
        )}
      >
        {label}
        {counts && <span className={clx("ml-1.5 tabular-nums", key === "to_return" && counts[key] > 0 ? "text-ui-fg-error" : "text-ui-fg-muted")}>{counts[key]}</span>}
      </button>
    ))}
  </div>
)
