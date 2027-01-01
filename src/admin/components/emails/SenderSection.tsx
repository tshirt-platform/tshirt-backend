import { Container, Heading, Input, Text } from "@medusajs/ui"
import type { EmailSettings, EmailSettingsView } from "../../lib/emails"
import { Field } from "../payments/Field"

type Props = { view: EmailSettingsView; draft: EmailSettings; onChange: (part: Partial<EmailSettings>) => void }

/** Who the emails come from, where answers go, and where their links lead */
export function SenderSection({ view: { fallback }, draft, onChange }: Props) {
  const own = draft.smtp.preset === "gmail" ? draft.smtp.user : ""
  const fields = [
    { key: "from_name" as const, label: "Tên người gửi", placeholder: fallback.from_name, hint: "Để trống thì dùng tên cửa hàng." },
    { key: "from_address" as const, label: "Địa chỉ gửi", placeholder: own || "donhang@tenshop.vn", hint: "Khách thấy mail đến từ địa chỉ này." },
    { key: "reply_to" as const, label: "Địa chỉ nhận trả lời", placeholder: draft.from_address || "hotro@tenshop.vn", hint: "Để trống thì khách trả lời về địa chỉ gửi." },
    {
      key: "shop_address" as const, label: "Email của cửa hàng", placeholder: fallback.shop_address || "chushop@gmail.com",
      hint: fallback.shop_address ? "Nơi nhận tin có đơn mới. Để trống thì dùng email liên hệ." : "Nơi nhận tin có đơn mới.",
    },
    {
      key: "store_url" as const, label: "Địa chỉ trang bán hàng", placeholder: fallback.store_url || "https://tenshop.vn",
      hint: fallback.store_url ? "Để trống thì link trong mail dẫn về địa chỉ đang hiện mờ." : "Link trong mail dẫn về đây.",
    },
  ]
  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Người gửi</Heading>
        <Text size="small" className="text-ui-fg-subtle">Logo, màu và thông tin liên hệ cuối mail lấy từ cài đặt của trang bán hàng.</Text>
      </div>
      <div className="grid gap-4 px-4 py-4 md:grid-cols-2 md:px-6">
        {fields.map(({ key, label, placeholder, hint }) => (
          <Field key={key} id={`mail-${key}`} label={label} hint={hint}>
            <Input id={`mail-${key}`} autoComplete="off" spellCheck={false} placeholder={placeholder} value={draft[key]} onChange={(e) => onChange({ [key]: e.target.value })} />
          </Field>
        ))}
      </div>
    </Container>
  )
}
