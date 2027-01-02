import { Plus, Trash } from "@medusajs/icons"
import { Button, IconButton, Input, Text } from "@medusajs/ui"
import type { DesignSettings } from "../../../../lib/site/design"
import { MAX_INKS } from "../../../../lib/site/limits"
import { moved } from "../../../lib/site"
import { useRowIds } from "../LinksCard"
import { MoveButtons } from "../MoveButtons"
import { Card } from "../Shell"

type Inks = DesignSettings["inks"]

/** What a new row starts with, so that it is not the same as a colour that is there already */
const IDEAS = ["#7b2d8b", "#6b4226", "#8a8d8f", "#5bc2e7", "#b5e48c", "#7a1f2b", "#f4a6a0", "#0b3d2e"]
const fresh = (inks: Inks): string => {
  const free = (hex: string) => !inks.some((i) => i.hex === hex)
  const grey = (n: number) => `#${n.toString(16).padStart(2, "0").repeat(3)}`
  return IDEAS.find(free) ?? Array.from({ length: MAX_INKS + 1 }, (_, i) => grey(40 + i * 8)).find(free) ?? IDEAS[0]
}

export function InksCard({ inks, onChange }: { inks: Inks; onChange: (inks: Inks) => void }) {
  const ids = useRowIds(inks.length)
  const change = (at: number, part: Partial<Inks[number]>) => onChange(inks.map((ink, i) => (i === at ? { ...ink, ...part } : ink)))
  return (
    <Card title="Màu chữ in lên áo" text="Các ô màu có sẵn cho chữ, viền, đổ khối và dải nền, theo thứ tự này. Khách vẫn tự chọn được màu khác. Đây không phải màu áo: màu áo đặt riêng ở từng sản phẩm, phần Cấu hình in, mục Màu vải. Bỏ một màu không làm đổi thiết kế đã lưu hay đơn đã đặt.">
      <ul className="flex flex-col gap-y-2">
        {inks.map((ink, i) => {
          const name = ink.name || `màu ${i + 1}`
          return (
            <li key={ids.list[i]} className="flex items-center gap-x-2">
              <input type="color" aria-label={`Mã màu của ${name}`} value={ink.hex} onChange={(e) => change(i, { hex: e.target.value })} className="size-8 shrink-0 cursor-pointer rounded-md border" />
              <div className="min-w-0 flex-1 md:max-w-xs">
                <Input aria-label={`Tên màu ${i + 1}`} placeholder="Tên màu" maxLength={30} autoComplete="off" value={ink.name} onChange={(e) => change(i, { name: e.target.value })} />
              </div>
              <Text size="small" className="text-ui-fg-muted hidden uppercase sm:block">{ink.hex}</Text>
              <div className="flex items-center">
                <MoveButtons name={name} at={i} count={inks.length} onMove={(by) => { ids.move(i, by); onChange(moved(inks, i, by)) }} />
                <IconButton size="small" variant="transparent" disabled={inks.length === 1} aria-label={`Bỏ ${name}`} onClick={() => { ids.drop(i); onChange(inks.filter((_, n) => n !== i)) }}><Trash /></IconButton>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="flex items-center gap-x-3">
        <Button size="small" variant="secondary" disabled={inks.length >= MAX_INKS} onClick={() => onChange([...inks, { name: "", hex: fresh(inks) }])}><Plus /> Thêm màu</Button>
        {inks.length >= MAX_INKS && <Text size="small" className="text-ui-fg-subtle">Đã đủ {MAX_INKS} màu.</Text>}
      </div>
    </Card>
  )
}
