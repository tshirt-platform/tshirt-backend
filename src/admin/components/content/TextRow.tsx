import { memo } from "react"
import { Badge, Button, Input, Text, Textarea } from "@medusajs/ui"
import { MAX_TEXT, missingPlaceholders, overrideProblem, placeholdersOf, type CatalogText } from "../../../lib/site/texts"

type Props = { text: CatalogText; value: string; changed: boolean; onChange: (text: CatalogText, value: string) => void }

const braces = (names: string[]) => names.map((n) => `{${n}}`).join(", ")

/** One text of the interface: what it says now, and under it what it said at first once that differs */
export const TextRow = memo(function TextRow({ text, value, changed, onChange }: Props) {
  const problem = changed ? overrideProblem(value, text.text) : null
  const missing = changed && !problem ? missingPlaceholders(value, text.text) : []
  const filled = placeholdersOf(text.text)
  const long = text.text.length > 60 || value.length > 60 || text.text.includes("\n")
  const field = { "aria-label": text.hint ?? text.text, "aria-invalid": Boolean(problem), value, maxLength: MAX_TEXT, onChange: (e: { target: { value: string } }) => onChange(text, e.target.value) }
  return (
    <li className="flex flex-col gap-y-1.5 px-4 py-3 md:px-6">
      {long ? <Textarea rows={Math.min(5, Math.ceil(value.length / 90) + 1)} {...field} /> : <Input autoComplete="off" {...field} />}
      {problem && <p role="alert" className="text-ui-fg-error text-sm">{problem}</p>}
      {missing.length > 0 && <Text size="small" className="text-ui-tag-orange-text">Chữ gốc có {braces(missing)}, câu của bạn không có. Khách sẽ không thấy phần đó.</Text>}
      {changed && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge size="2xsmall" color="blue">Đã đổi</Badge>
          <Text size="small" className="text-ui-fg-subtle min-w-0 flex-1 break-words">Chữ gốc: {text.text}</Text>
          <Button size="small" variant="transparent" onClick={() => onChange(text, text.text)}>Về chữ gốc</Button>
        </div>
      )}
      {(text.hint || filled.length > 0) && (
        <Text size="small" className="text-ui-fg-muted">
          {[text.hint?.replace(/\.$/, ""), filled.length > 0 && `Chỗ tự điền: ${braces(filled)}, giữ nguyên cả dấu ngoặc`].filter(Boolean).join(". ")}
        </Text>
      )}
    </li>
  )
})
