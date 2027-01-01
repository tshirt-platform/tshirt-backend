import { ArrowDownMini, ArrowUpMini } from "@medusajs/icons"
import { IconButton } from "@medusajs/ui"

type Props = { name: string; at: number; count: number; onMove: (by: -1 | 1) => void; disabled?: boolean }

export const MoveButtons = ({ name, at, count, onMove, disabled }: Props) => (
  <div className="flex shrink-0">
    <IconButton size="small" variant="transparent" disabled={disabled || at === 0} aria-label={`Đưa ${name} lên`} onClick={() => onMove(-1)}><ArrowUpMini /></IconButton>
    <IconButton size="small" variant="transparent" disabled={disabled || at === count - 1} aria-label={`Đưa ${name} xuống`} onClick={() => onMove(1)}><ArrowDownMini /></IconButton>
  </div>
)
