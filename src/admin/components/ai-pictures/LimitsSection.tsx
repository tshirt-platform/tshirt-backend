import { Container, Heading, Input, Text } from "@medusajs/ui"
import { dollars, type AiPictureSettings, type AiPictureSettingsView } from "../../lib/ai-pictures"
import { Field } from "../payments/Field"

type Props = {
  view: AiPictureSettingsView
  draft: AiPictureSettings
  onChange: (part: Partial<AiPictureSettings>) => void
}

const DAYS = 30

/** How much may be drawn, what that costs at most, and what was used */
export function LimitsSection({ view, draft, onChange }: Props) {
  const price = view.providers.find((p) => p.id === draft.provider)?.qualities.find((q) => q.id === draft.quality)?.usd ?? 0
  const fields = [
    { key: "per_request" as const, label: "Số ảnh mỗi lần", hint: "Từ 1 đến 4 ảnh để khách chọn.", digits: 1 },
    { key: "customer_daily" as const, label: "Số lần mỗi khách một ngày", hint: "Tính theo trình duyệt của khách.", digits: 3 },
    { key: "shop_daily" as const, label: "Số ảnh cả cửa hàng một ngày", hint: "Đủ số này thì công cụ nghỉ đến nửa đêm.", digits: 5 },
  ]
  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Giới hạn và chi phí</Heading>
        <Text size="small" className="text-ui-fg-subtle">Số ảnh cả cửa hàng là mức chặn tiền. Một mạng (cùng wifi, cùng trạm 4G) dùng nhiều nhất {view.network_daily} ảnh một ngày.</Text>
      </div>
      <div className="grid gap-4 px-4 py-4 md:grid-cols-3 md:px-6">
        {fields.map(({ key, label, hint, digits }) => (
          <Field key={key} id={`ai-${key}`} label={label} hint={hint}>
            <Input
              id={`ai-${key}`} inputMode="numeric" value={draft[key] ? String(draft[key]) : ""}
              onChange={(e) => onChange({ [key]: Number(e.target.value.replace(/\D/g, "").slice(0, digits)) })}
            />
          </Field>
        ))}
      </div>
      <div className="flex flex-col gap-y-1 px-4 py-4 md:px-6">
        <Text size="small">
          Nhiều nhất {dollars(draft.shop_daily * price)} một ngày, {dollars(draft.shop_daily * price * DAYS)} một tháng {DAYS} ngày.
        </Text>
        <Text size="small">
          Hôm nay đã vẽ {view.today.pictures} ảnh, khoảng {dollars(view.today.usd)}. Tháng này {view.month.pictures} ảnh, khoảng {dollars(view.month.usd)}.
        </Text>
        <Text size="small" className="text-ui-fg-subtle">Tính theo bảng giá của dịch vụ, chưa có thuế. Số tiền đúng nằm trên hoá đơn của họ.</Text>
      </div>
    </Container>
  )
}
