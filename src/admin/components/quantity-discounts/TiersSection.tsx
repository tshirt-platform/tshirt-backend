import { Plus, Trash } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, Input, Text } from "@medusajs/ui"
import { addedTier, type DraftTier } from "../../lib/quantity-discounts"

const MAX_TIERS = 10
const digits = (text: string, max: number) => text.replace(/\D/g, "").slice(0, max)

type Props = { tiers: DraftTier[]; onChange: (tiers: DraftTier[]) => void }

export function TiersSection({ tiers, onChange }: Props) {
  const edit = (key: number, part: Partial<DraftTier>) => onChange(tiers.map((t) => (t.key === key ? { ...t, ...part } : t)))
  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Các mức giảm</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Tính trên tổng số sản phẩm trong giỏ, không kể mẫu, màu, size hay thiết kế. Khách được một mức, là mức cao nhất đã đạt.
        </Text>
      </div>
      {tiers.length === 0 && <Text size="small" className="text-ui-fg-subtle px-4 py-4 md:px-6">Chưa có mức nào.</Text>}
      {tiers.map((tier, i) => (
        <div key={tier.key} className="flex items-center gap-x-2 px-4 py-3 md:px-6">
          <Text size="small">Từ</Text>
          <div className="w-16 shrink-0">
            <Input aria-label={`Mức ${i + 1}: số lượng`} inputMode="numeric" value={tier.from} onChange={(e) => edit(tier.key, { from: digits(e.target.value, 4) })} />
          </div>
          <Text size="small">sản phẩm giảm</Text>
          <div className="w-14 shrink-0">
            <Input aria-label={`Mức ${i + 1}: phần trăm giảm`} inputMode="numeric" value={tier.percent} onChange={(e) => edit(tier.key, { percent: digits(e.target.value, 2) })} />
          </div>
          <Text size="small">%</Text>
          <IconButton size="small" variant="transparent" className="ml-auto" aria-label={`Xoá mức ${i + 1}`} onClick={() => onChange(tiers.filter((t) => t.key !== tier.key))}>
            <Trash />
          </IconButton>
        </div>
      ))}
      {tiers.length < MAX_TIERS && (
        <div className="px-4 py-4 md:px-6">
          <Button size="small" variant="secondary" onClick={() => onChange([...tiers, addedTier(tiers)])}><Plus /> Thêm mức</Button>
        </div>
      )}
    </Container>
  )
}
