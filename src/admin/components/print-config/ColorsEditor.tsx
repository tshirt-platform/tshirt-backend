import { Badge, Button, Input, Switch } from "@medusajs/ui"
import type { GarmentColor } from "@tshirt-platform/shared"
import { isHex, isSold, missingColors, shaded } from "../../lib/fabric-colors"
import { MissingColors } from "./MissingColors"

type Props = {
  colors: GarmentColor[]
  /** The colours among the options of the product; null when it has no such option */
  sold: string[] | null
  onChange: (colors: GarmentColor[]) => void
}

const HEADERS = ["Tên màu", "Màu hiển thị", "Vải tối", "Cần lót trắng", "Mã NCC (Pantone TCX)", ""]

export function ColorsEditor({ colors, sold, onChange }: Props) {
  const update = (i: number, patch: Partial<GarmentColor>) =>
    onChange(colors.map((c, j) => (j === i ? { ...c, ...patch } : c)))

  return (
    <div className="flex flex-col gap-y-3">
      <p className="text-ui-fg-subtle text-sm">
        Khách chỉ chọn được màu vừa có trong biến thể của sản phẩm, vừa có dòng ở bảng này. Màu hiển thị chỉ để xem trên màn hình. Mã nhà cung cấp mới là thứ dùng để đặt vải và gửi cho xưởng in.
      </p>
      <MissingColors names={missingColors(sold, colors)} onAdd={(rows) => onChange([...colors, ...rows])} />
      <div className="-m-1 overflow-x-auto p-1">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="text-ui-fg-subtle">
              {HEADERS.map((h) => (
                <th key={h} className="pb-2 pr-2 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {colors.map((c, i) => (
              <tr key={i}>
                <td className="pb-2 pr-2">
                  <div className="flex items-center gap-x-2">
                    <Input size="small" aria-label={`Tên màu ${i + 1}`} value={c.name} onChange={(e) => update(i, { name: e.target.value })} />
                    {c.name.trim() !== "" && !isSold(sold, c.name) && <Badge size="2xsmall" className="whitespace-nowrap">Không bán</Badge>}
                  </div>
                </td>
                <td className="pb-2 pr-2">
                  <div className="flex items-center gap-x-2">
                    <input
                      type="color"
                      aria-label={`Màu ${c.name}`}
                      value={isHex(c.hex) ? c.hex : "#000000"}
                      onChange={(e) => update(i, shaded(c, e.target.value.toUpperCase()))}
                      className="size-8 cursor-pointer rounded border"
                    />
                    <Input size="small" className="w-24" aria-label={`Mã màu ${c.name}`} placeholder="#RRGGBB" aria-invalid={!isHex(c.hex)} value={c.hex} onChange={(e) => update(i, shaded(c, e.target.value))} />
                  </div>
                </td>
                <td className="pb-2 pr-2">
                  <Switch checked={c.is_dark} onCheckedChange={(v) => update(i, { is_dark: v })} />
                </td>
                <td className="pb-2 pr-2">
                  <Switch checked={c.needs_underbase} onCheckedChange={(v) => update(i, { needs_underbase: v })} />
                </td>
                <td className="pb-2 pr-2">
                  <Input
                    size="small"
                    value={c.supplier_code ?? ""}
                    onChange={(e) => update(i, { supplier_code: e.target.value || null })}
                  />
                </td>
                <td className="pb-2">
                  <Button size="small" variant="secondary" disabled={colors.length <= 1} onClick={() => onChange(colors.filter((_, j) => j !== i))}>
                    Xoá
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <Button
          size="small"
          variant="secondary"
          onClick={() => onChange([...colors, { name: "", hex: "#FFFFFF", is_dark: false, needs_underbase: true }])}
        >
          Thêm màu
        </Button>
      </div>
    </div>
  )
}
