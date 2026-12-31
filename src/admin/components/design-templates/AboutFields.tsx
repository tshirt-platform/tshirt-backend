import { useState } from "react"
import { Checkbox, Heading, Input, Label, RadioGroup, Switch, Text } from "@medusajs/ui"
import { SHIRT_TYPES, type GarmentColor } from "@tshirt-platform/shared"
import { SHIRT_TYPE_LABEL } from "../../lib/shirt-type"
import { plain, type Draft } from "../../lib/template-form"
import type { ProductChoice } from "../../lib/templates"

type Props = {
  draft: Draft
  colors: GarmentColor[]
  products: ProductChoice[]
  onChange: (change: Partial<Draft>) => void
}

const toggled = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

function Tick({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: () => void }) {
  return (
    <div className="flex min-h-8 items-center gap-x-2">
      <Checkbox id={id} checked={checked} onCheckedChange={onChange} />
      <Label size="small" weight="regular" htmlFor={id}>{label}</Label>
    </div>
  )
}

function Offer({ draft, products, onChange }: Omit<Props, "colors">) {
  const [search, setSearch] = useState("")
  const shown = products.filter((p) => plain(p.title).includes(plain(search)))
  return (
    <div className="flex flex-col gap-y-2">
      <Label size="small">Dùng cho</Label>
      <RadioGroup value={draft.limited ? "some" : "all"} onValueChange={(v) => onChange({ limited: v === "some" })} aria-label="Dùng cho">
        {[["all", "Mọi sản phẩm"], ["some", "Chỉ một số sản phẩm"]].map(([value, label]) => (
          <div key={value} className="flex items-center gap-x-2">
            <RadioGroup.Item id={`offer-${value}`} value={value} />
            <Label size="small" weight="regular" htmlFor={`offer-${value}`}>{label}</Label>
          </div>
        ))}
      </RadioGroup>
      {draft.limited && (
        <div className="flex flex-col gap-y-3 rounded-lg border p-3">
          <div>
            <Text size="small" weight="plus">Theo loại</Text>
            <div className="grid grid-cols-2 gap-x-3">
              {SHIRT_TYPES.map((t) => (
                <Tick key={t} id={`type-${t}`} label={SHIRT_TYPE_LABEL[t]} checked={draft.product_types.includes(t)} onChange={() => onChange({ product_types: toggled(draft.product_types, t) })} />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-y-1">
            <Text size="small" weight="plus">Hoặc từng sản phẩm</Text>
            {products.length > 8 && <Input size="small" type="search" aria-label="Tìm sản phẩm" placeholder="Tìm sản phẩm" value={search} onChange={(e) => setSearch(e.target.value)} />}
            <div className="max-h-48 overflow-y-auto">
              {shown.map((p) => (
                <Tick key={p.id} id={`product-${p.id}`} label={p.title} checked={draft.product_ids.includes(p.id)} onChange={() => onChange({ product_ids: toggled(draft.product_ids, p.id) })} />
              ))}
              {shown.length === 0 && <Text size="small" className="text-ui-fg-subtle">Không có sản phẩm nào.</Text>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** Everything about a template but its drawing */
export function AboutFields({ draft, colors, products, onChange }: Props) {
  return (
    <section className="flex flex-col gap-y-4">
      <Heading level="h2">Thông tin</Heading>
      <div className="flex flex-col gap-y-1.5">
        <Label size="small" htmlFor="template-name">Tên mẫu</Label>
        <Input id="template-name" value={draft.name} maxLength={60} placeholder="Ví dụ: Áo lớp 12A" autoComplete="off" onChange={(e) => onChange({ name: e.target.value })} />
      </div>
      <div className="flex flex-col gap-y-1.5" role="group" aria-label="Màu vải hợp nhất">
        <Label size="small">Màu vải hợp nhất: {draft.cloth}</Label>
        <div className="flex flex-wrap gap-2">
          {colors.map((c) => (
            <button
              key={c.name}
              type="button"
              title={c.name}
              aria-label={c.name}
              aria-pressed={draft.cloth === c.name}
              onClick={() => onChange({ cloth: c.name })}
              className={`size-8 rounded-full border ${draft.cloth === c.name ? "outline outline-2 outline-offset-2 outline-ui-fg-interactive" : ""}`}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
        <Text size="xsmall" className="text-ui-fg-subtle">Trang chủ treo mẫu trên áo màu này. Khách vẫn đổi được màu khác.</Text>
      </div>
      <Offer draft={draft} products={products} onChange={onChange} />
      <div className="flex items-center gap-x-2">
        <Switch id="template-visible" checked={draft.is_visible} onCheckedChange={(is_visible) => onChange({ is_visible })} />
        <Label size="small" htmlFor="template-visible">{draft.is_visible ? "Khách đang thấy mẫu này" : "Đang ẩn với khách"}</Label>
      </div>
    </section>
  )
}
