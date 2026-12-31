import { Container, Heading, Input, Label, Switch, Text } from "@medusajs/ui"
import type { PaymentSettings, PaymentSettingsView } from "../../lib/payments"

type Props = {
  view: PaymentSettingsView
  draft: PaymentSettings
  onChange: (part: Partial<PaymentSettings>) => void
}

/** Which ways to pay customers see at checkout */
export function MethodsSection({ view, draft, onChange }: Props) {
  const rows = [
    { key: "cod" as const, title: "Trả tiền khi nhận hàng (COD)", text: "Khách trả toàn bộ cho người giao hàng." },
    { key: "deposit" as const, title: "Đặt cọc bằng chuyển khoản", text: `Khách chuyển ${draft.percent || "…"}% trước, phần còn lại trả khi nhận hàng.` },
    { key: "full" as const, title: "Chuyển khoản đủ", text: "Khách chuyển toàn bộ trước, khi nhận hàng không trả gì nữa." },
  ]
  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Cách thanh toán</Heading>
        <Text size="small" className="text-ui-fg-subtle">Khách chỉ thấy những cách đang bật. Phải bật ít nhất một cách.</Text>
      </div>
      {rows.map(({ key, title, text }) => (
        <div key={key} className="flex flex-col gap-y-3 px-4 py-4 md:px-6">
          <div className="flex items-start justify-between gap-x-4">
            <div>
              <Label htmlFor={`pay-${key}`} size="small" weight="plus">{title}</Label>
              <Text size="small" className="text-ui-fg-subtle">{text}</Text>
            </div>
            <Switch className="shrink-0" id={`pay-${key}`} checked={draft[key]} onCheckedChange={(v) => onChange({ [key]: v })} />
          </div>
          {key === "deposit" && draft.deposit && (
            <div className="flex items-center gap-x-2">
              <Label htmlFor="deposit-percent" size="small" className="whitespace-nowrap">Đặt cọc</Label>
              <div className="w-14 shrink-0">
                <Input
                  id="deposit-percent"
                  inputMode="numeric"
                  value={draft.percent ? String(draft.percent) : ""}
                  onChange={(e) => onChange({ percent: Number(e.target.value.replace(/\D/g, "").slice(0, 2)) })}
                />
              </div>
              <Text size="small">% tổng đơn (tròn nghìn)</Text>
            </div>
          )}
        </div>
      ))}
      {view.missing.length > 0 && (
        <Text size="small" className="text-ui-fg-subtle px-4 py-4 md:px-6">
          Hai cách chuyển khoản chỉ bật được khi đã điền đủ. Còn thiếu: {view.missing.join(", ")}.
        </Text>
      )}
    </Container>
  )
}
