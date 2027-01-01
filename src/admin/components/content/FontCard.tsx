import { RadioGroup, Text } from "@medusajs/ui"
import { HEADING_FONTS } from "../../../lib/site/fonts"
import { Card } from "./Shell"

const SAMPLE = "Mặc lên trông thế này"
/** Only for showing them here: without a connection to Google the names and notes are still enough to choose by */
const SHEET = `https://fonts.googleapis.com/css2?${HEADING_FONTS.map((f) => `family=${f.label.replace(/ /g, "+")}${f.weight === 400 ? "" : `:wght@${f.weight}`}`).join("&")}&display=swap`

export const FontCard = ({ value, onChange }: { value: string; onChange: (id: string) => void }) => (
  <Card title="Phông tiêu đề" text="Dùng cho tên cửa hàng và các tiêu đề lớn. Chữ thường trong trang luôn là Be Vietnam Pro.">
    <link rel="stylesheet" href={SHEET} />
    <RadioGroup value={value} onValueChange={onChange} aria-label="Phông tiêu đề" className="grid gap-2 md:grid-cols-2">
      {HEADING_FONTS.map((f) => (
        <label key={f.id} htmlFor={`font-${f.id}`} className={`flex cursor-pointer items-start gap-x-3 rounded-lg border p-3 ${value === f.id ? "border-ui-border-interactive" : ""}`}>
          <RadioGroup.Item id={`font-${f.id}`} value={f.id} className="mt-1" />
          <span className="min-w-0">
            <span className="block text-2xl leading-tight" style={{ fontFamily: `"${f.label}", sans-serif`, fontWeight: f.weight }}>{SAMPLE}</span>
            <Text size="small" as="span" className="text-ui-fg-subtle">{f.label}. {f.note}</Text>
          </span>
        </label>
      ))}
    </RadioGroup>
  </Card>
)
