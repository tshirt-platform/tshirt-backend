import { useState } from "react"
import { Input, Select } from "@medusajs/ui"
import type { Place } from "../../lib/places"

const OTHER = "other"
const NONE = "none"

type Props = { value: string; places: Place[]; onChange: (href: string) => void; label: string; optional?: boolean }

/** Where a link leads: one of the store's own places, or an address typed in */
export function HrefField({ value, places, onChange, label, optional }: Props) {
  const known = places.some((p) => p.href === value)
  const [typing, setTyping] = useState(value !== "" && !known)
  const chosen = typing ? OTHER : known ? value : optional && !value ? NONE : undefined
  return (
    <div className="flex min-w-0 flex-col gap-y-2">
      <Select
        value={chosen}
        onValueChange={(v) => {
          setTyping(v === OTHER)
          onChange(v === OTHER || v === NONE ? "" : v)
        }}
      >
        <Select.Trigger aria-label={label}><Select.Value placeholder="Chọn nơi dẫn tới" /></Select.Trigger>
        <Select.Content>
          {optional && <Select.Item value={NONE}>Không có nút</Select.Item>}
          {places.map((p) => <Select.Item key={p.href} value={p.href}>{p.label}</Select.Item>)}
          <Select.Item value={OTHER}>Địa chỉ khác…</Select.Item>
        </Select.Content>
      </Select>
      {typing && <Input aria-label={`${label}: địa chỉ`} placeholder="https://… hoặc /ten-trang" maxLength={500} value={value} onChange={(e) => onChange(e.target.value.trim())} />}
    </div>
  )
}
