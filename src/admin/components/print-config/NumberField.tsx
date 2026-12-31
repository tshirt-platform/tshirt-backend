import { useId, useState } from "react"
import { Input, Label } from "@medusajs/ui"
import { formatNumber } from "../../lib/print-text"

type Props = {
  label: string
  value: number
  unit: string
  onChange: (value: number) => void
  hint?: string
  error?: string
  /** What the arrow keys add or take away */
  step?: number
}

/** A number typed the Vietnamese way (35,5). Half-typed text never reaches the form, and leaving the field tidies it */
export function NumberField({ label, value, unit, onChange, hint, error, step = 1 }: Props) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)

  function type(text: string) {
    setDraft(text)
    const plain = text.trim().replace(",", ".")
    if (/^-?(\d+\.?\d*|\.\d+)$/.test(plain)) onChange(Number(plain))
  }

  function nudge(e: React.KeyboardEvent) {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return
    e.preventDefault()
    setDraft(null)
    onChange(Math.round((value + (e.key === "ArrowUp" ? step : -step)) * 100) / 100)
  }

  return (
    <div className="flex min-w-0 flex-col gap-y-1">
      <Label size="small" htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-x-2">
        <Input
          id={id}
          size="small"
          className="w-20 tabular-nums"
          inputMode="decimal"
          autoComplete="off"
          value={draft ?? formatNumber(value)}
          aria-invalid={error !== undefined}
          aria-describedby={hint || error ? `${id}-note` : undefined}
          onChange={(e) => type(e.target.value)}
          onKeyDown={nudge}
          onBlur={() => setDraft(null)}
        />
        <span className="text-ui-fg-subtle shrink-0 text-sm">{unit}</span>
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className={`text-xs ${error ? "text-ui-fg-error" : "text-ui-fg-subtle"}`}>{error ?? hint}</p>
      )}
    </div>
  )
}
