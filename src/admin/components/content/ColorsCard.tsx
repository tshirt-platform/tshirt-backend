import { Button, InlineTip, Label, Text } from "@medusajs/ui"
import { contrastProblems, type SiteColors } from "../../../lib/site/contrast"
import { deriveColors } from "../../../lib/site/derive-colors"
import { SITE_DEFAULTS } from "../../../lib/site/defaults"
import { Card } from "./Shell"

type Props = { colors: SiteColors; onChange: (colors: SiteColors) => void }

const NAMES: { key: keyof SiteColors; label: string; where: string }[] = [
  { key: "ink", label: "Chữ và nút chính", where: "Chữ, viền, nút đậm, phần cuối trang chủ" },
  { key: "accent", label: "Màu nhấn", where: "Phần đầu trang chủ" },
  { key: "leaf", label: "Màu phụ 1", where: "Phần quy trình in" },
  { key: "sun", label: "Màu phụ 2", where: "Phần giá, nút nổi bật" },
  { key: "background", label: "Nền trang", where: "Nền của mọi trang" },
]

function ColorInput({ label, where, value, onChange }: { label: string; where: string; value: string; onChange: (hex: string) => void }) {
  return (
    <label className="flex items-center gap-x-3">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="size-10 shrink-0 cursor-pointer rounded-md border" />
      <span className="min-w-0">
        <span className="txt-compact-small-plus block">{label} <span className="text-ui-fg-muted font-normal uppercase">{value}</span></span>
        <span className="text-ui-fg-subtle txt-compact-small block">{where}</span>
      </span>
    </label>
  )
}

/** The colours next to a small picture of what they do to the store, with the words as the store will colour them */
function Sample({ colors }: { colors: SiteColors }) {
  const c = deriveColors(colors)
  const strip = "flex items-center justify-between gap-x-3 px-4 py-3"
  return (
    <div aria-hidden className="overflow-hidden rounded-lg border text-sm font-semibold" style={{ backgroundColor: c.background, color: c.ink }}>
      <div className={strip}><span>Tên cửa hàng</span><span className="px-3 py-1.5" style={{ backgroundColor: c.ink, color: c.paper }}>Bắt đầu thiết kế</span></div>
      <div className={strip} style={{ backgroundColor: c.accent, color: c.onAccent }}>Phần đầu trang chủ</div>
      <div className={strip} style={{ backgroundColor: c.leaf, color: c.onLeaf }}>Áo được in thế nào</div>
      <div className={strip} style={{ backgroundColor: c.sun, color: c.onSun }}><span>Giá</span><span>190.000 đ</span></div>
      <div className={strip} style={{ backgroundColor: c.ink, color: c.paper }}><span>Tới lượt bạn</span><span className="px-3 py-1.5" style={{ backgroundColor: c.sun, color: c.onSun }}>Chọn áo</span></div>
    </div>
  )
}

export function ColorsCard({ colors, onChange }: Props) {
  const problems = contrastProblems(colors)
  const first = SITE_DEFAULTS.brand.colors
  return (
    <Card title="Màu" text="Bấm vào ô màu để đổi. Mẫu bên cạnh đổi theo ngay.">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-y-3">
          {NAMES.map(({ key, label, where }) => (
            <ColorInput key={key} label={label} where={where} value={colors[key]} onChange={(hex) => onChange({ ...colors, [key]: hex })} />
          ))}
          <div><Button size="small" variant="secondary" disabled={JSON.stringify(colors) === JSON.stringify(first)} onClick={() => onChange(first)}>Về màu ban đầu</Button></div>
        </div>
        <div className="flex flex-col gap-y-3">
          <Label size="small" weight="plus">Xem thử</Label>
          <Sample colors={colors} />
        </div>
      </div>
      {problems.length > 0 && (
        <InlineTip label="Khó đọc" variant="warning">
          <Text size="small" as="span">
            {problems.map((p) => p.text).join("; ")}: hai màu gần nhau quá. Hãy chọn một màu đậm và một màu nhạt hơn. Nếu vẫn lưu, trang cửa hàng tự đổi màu chữ ở những chỗ này cho đọc được.
          </Text>
        </InlineTip>
      )}
    </Card>
  )
}
