import { useId, type ReactNode } from "react"
import { Input, Text, Textarea } from "@medusajs/ui"
import { Field } from "../payments/Field"

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  max: number
  hint?: ReactNode
  placeholder?: string
  /** Rows of a field for more than one line */
  rows?: number
  type?: "text" | "tel" | "email" | "url"
}

/** A labelled text field. It says how much room is left once that gets scarce */
export function TextField({ label, value, onChange, max, hint, placeholder, rows, type = "text" }: Props) {
  const id = useId()
  const left = max - value.length
  const common = { id, value, maxLength: max, placeholder, autoComplete: "off" }
  return (
    <Field id={id} label={label} hint={left <= max * 0.1 && value ? `Còn ${left} ký tự.` : hint}>
      {rows ? (
        <Textarea {...common} rows={rows} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input {...common} type={type} inputMode={type} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  )
}

/** A setting that is on or off, with what it means under it */
export const Row = ({ title, text, htmlFor, children }: { title: string; text?: ReactNode; htmlFor?: string; children: ReactNode }) => (
  <div className="flex items-start justify-between gap-x-4">
    <div>
      <label htmlFor={htmlFor} className="txt-compact-small-plus">{title}</label>
      {text && <Text size="small" className="text-ui-fg-subtle">{text}</Text>}
    </div>
    {children}
  </div>
)
