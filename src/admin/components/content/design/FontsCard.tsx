import { Input, Label, Select, Switch, Text } from "@medusajs/ui"
import type { DesignSettings } from "../../../../lib/site/design"
import { everyFont } from "../../../../lib/site/design-defaults"
import { moved } from "../../../lib/site"
import { MoveButtons } from "../MoveButtons"
import { Card } from "../Shell"

type Fonts = Pick<DesignSettings, "fonts" | "default_font">
type Id = DesignSettings["fonts"][number]["id"]

/** The families of DESIGN_FONTS in tshirt-store, only for showing them here */
const FACES: Record<Id, [family: string, weight: number]> = {
  "Áp phích": ["Big Shoulders", 850],
  Cao: ["Oswald", 600],
  Gọn: ["Be Vietnam Pro", 600],
  Tròn: ["Baloo 2", 700],
  Khối: ["Bungee", 400],
  Khuôn: ["Saira Stencil One", 400],
  "Cổ điển": ["Playfair Display", 800],
  "Bảng hiệu": ["Lobster", 400],
  Cọ: ["Pacifico", 400],
  "Viết tay": ["Dancing Script", 700],
}
const SHEET = `https://fonts.googleapis.com/css2?${Object.values(FACES).map(([f, w]) => `family=${f.replace(/ /g, "+")}${w === 400 ? "" : `:wght@${w}`}`).join("&")}&display=swap`

export function FontsCard({ fonts, default_font, onChange }: Fonts & { onChange: (change: Partial<Fonts>) => void }) {
  const all = everyFont(fonts)
  const change = (at: number, part: { name?: string; on?: boolean }) => onChange({ fonts: all.map((f, i) => (i === at ? { ...f, ...part } : f)) })
  return (
    <Card title="Phông chữ" text="Các phông khách chọn được, theo thứ tự này. Thiết kế, đơn hàng và mẫu đang dùng một phông đã tắt vẫn hiện và in đúng phông đó.">
      <link rel="stylesheet" href={SHEET} />
      <div className="flex flex-col gap-y-1 md:max-w-xs">
        <Label htmlFor="default-font" size="small" weight="plus">Phông mặc định</Label>
        <Select value={default_font} onValueChange={(id) => onChange({ default_font: id })}>
          <Select.Trigger id="default-font"><Select.Value /></Select.Trigger>
          <Select.Content>{all.filter((f) => f.on).map((f) => <Select.Item key={f.id} value={f.id}>{f.name || f.id}</Select.Item>)}</Select.Content>
        </Select>
        <Text size="small" className="text-ui-fg-subtle">Dùng cho chữ khách mới thêm và câu khách gõ thử trên trang chủ.</Text>
      </div>
      <ul className="flex flex-col divide-y">
        {all.map((font, i) => {
          const [family, weight] = FACES[font.id]
          const isDefault = font.id === default_font
          return (
            <li key={font.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 py-2 md:grid-cols-[14rem_minmax(0,1fr)_auto_auto]">
              <span aria-hidden className={`truncate text-2xl leading-9 max-md:col-span-3 ${font.on ? "" : "opacity-40"}`} style={{ fontFamily: `"${family}", sans-serif`, fontWeight: weight }}>Chữ trên áo</span>
              <div className="min-w-0 md:max-w-xs">
                <Input aria-label={`Tên phông ${family}`} placeholder={font.id} maxLength={30} autoComplete="off" value={font.name} onChange={(e) => change(i, { name: e.target.value })} />
              </div>
              <span title={isDefault ? "Phông mặc định luôn bật. Muốn tắt, hãy chọn phông mặc định khác trước." : undefined} className="flex">
                <Switch aria-label={`Cho khách dùng phông ${font.name || font.id}`} checked={font.on} disabled={isDefault} onCheckedChange={(on) => change(i, { on })} />
              </span>
              <MoveButtons name={font.name || font.id} at={i} count={all.length} onMove={(by) => onChange({ fonts: moved(all, i, by) })} />
            </li>
          )
        })}
      </ul>
      <Text size="small" className="text-ui-fg-subtle">Phông mặc định luôn bật. Tên phông nên từ 1 đến 2 từ.</Text>
    </Card>
  )
}
