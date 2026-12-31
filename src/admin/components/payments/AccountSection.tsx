import { Container, Heading, InlineTip, Input, Select, Text } from "@medusajs/ui"
import { BANKS, bankAdvice } from "../../../lib/transfer/banks"
import type { PaymentSettings } from "../../lib/payments"
import { Field } from "./Field"

type Props = { draft: PaymentSettings; onChange: (part: Partial<PaymentSettings>) => void }

/** The account customers transfer to */
export function AccountSection({ draft, onChange }: Props) {
  const advice = bankAdvice(draft.bank, draft.virtual_account, draft.memo_words)
  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Tài khoản nhận tiền</Heading>
        <Text size="small" className="text-ui-fg-subtle">Tài khoản đã liên kết với SePay. Khách thấy thông tin này trên trang chuyển khoản.</Text>
      </div>
      <div className="grid gap-4 px-4 py-4 md:grid-cols-2 md:px-6">
        <Field id="bank" label="Ngân hàng" hint="Chỉ gồm các ngân hàng SePay kết nối được.">
          <Select value={draft.bank} onValueChange={(bank) => onChange({ bank })}>
            <Select.Trigger id="bank"><Select.Value placeholder="Chọn ngân hàng" /></Select.Trigger>
            <Select.Content>
              {BANKS.map((b) => <Select.Item key={b.id} value={b.id}>{b.id}</Select.Item>)}
            </Select.Content>
          </Select>
        </Field>
        <Field id="account-number" label="Số tài khoản">
          <Input id="account-number" autoComplete="off" value={draft.account_number} onChange={(e) => onChange({ account_number: e.target.value })} />
        </Field>
        <Field id="account-holder" label="Tên chủ tài khoản" hint="Ghi đúng như trên app ngân hàng để khách đối chiếu.">
          <Input id="account-holder" autoComplete="off" value={draft.account_holder} onChange={(e) => onChange({ account_holder: e.target.value })} />
        </Field>
        <Field id="virtual-account" label="Số tài khoản ảo (nếu có)" hint="Chỉ điền VA chính thức: một dãy số tài khoản đầy đủ, khách chuyển thẳng vào được. VA theo nội dung (mã ngắn như TKP001) thì ghi vào ô “Chữ cố định trong nội dung”.">
          <Input id="virtual-account" autoComplete="off" value={draft.virtual_account} onChange={(e) => onChange({ virtual_account: e.target.value })} />
        </Field>
        <Field id="memo-words" label="Chữ cố định trong nội dung (nếu có)" hint="Ví dụ SEVQR với VietinBank, hoặc TKP001 nếu SePay cấp cho bạn VA theo nội dung.">
          <Input id="memo-words" autoComplete="off" value={draft.memo_words} onChange={(e) => onChange({ memo_words: e.target.value.toUpperCase() })} />
        </Field>
        <Field id="code-prefix" label="Tiền tố mã thanh toán" hint={`2 đến 5 chữ cái. Mỗi đơn có một mã, ví dụ ${draft.code_prefix || "DH"}7K3MX9QWAE.`}>
          <Input id="code-prefix" autoComplete="off" maxLength={5} value={draft.code_prefix} onChange={(e) => onChange({ code_prefix: e.target.value.toUpperCase() })} />
        </Field>
        {advice && <InlineTip label="Lưu ý" variant="warning" className="md:col-span-2">{advice}</InlineTip>}
      </div>
    </Container>
  )
}
