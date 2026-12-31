import type { ReactNode } from "react"
import { Hint, Label } from "@medusajs/ui"

type Props = { id: string; label: string; hint?: ReactNode; children: ReactNode }

export const Field = ({ id, label, hint, children }: Props) => (
  <div className="flex flex-col gap-y-1">
    <Label htmlFor={id} size="small" weight="plus">{label}</Label>
    {children}
    {hint && <Hint>{hint}</Hint>}
  </div>
)
