import { Label, Select } from "@medusajs/ui"
import { SHIRT_TYPES, type ShirtType } from "@tshirt-platform/shared"
import { SHIRT_TYPE_LABEL } from "../../lib/shirt-type"

type Props = {
  value: ShirtType
  onChange: (type: ShirtType) => void
}

/** The kind of product decides what is measured and drawn: a chest and collar, or a width and height */
export function ShirtTypeSelect({ value, onChange }: Props) {
  return (
    <div className="flex max-w-xs flex-col gap-y-1">
      <Label size="small" htmlFor="shirt-type">Loại sản phẩm</Label>
      <Select size="small" value={value} onValueChange={(v) => onChange(SHIRT_TYPES.find((t) => t === v) ?? value)}>
        <Select.Trigger id="shirt-type"><Select.Value /></Select.Trigger>
        <Select.Content>
          {SHIRT_TYPES.map((type) => <Select.Item key={type} value={type}>{SHIRT_TYPE_LABEL[type]}</Select.Item>)}
        </Select.Content>
      </Select>
    </div>
  )
}
