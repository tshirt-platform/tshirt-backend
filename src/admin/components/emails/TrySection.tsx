import { useState } from "react"
import { Button, Container, Heading, InlineTip, Input, Select, Text } from "@medusajs/ui"
import { sendTrial, type Answer, type EmailSettingsView, type Kind } from "../../lib/emails"
import { Field } from "../payments/Field"

/** Sends one email about a made-up order, with what is saved */
export function TrySection({ view, changed }: { view: EmailSettingsView; changed: boolean }) {
  const [kind, setKind] = useState<Kind>("order_placed")
  const [to, setTo] = useState(view.settings.shop_address || view.fallback.shop_address)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Answer | null>(null)

  async function send() {
    setBusy(true)
    setResult(await sendTrial(kind, to).catch((e: unknown) => ({ ok: false, message: e instanceof Error ? e.message : "Không gửi được" })))
    setBusy(false)
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Gửi thử</Heading>
        <Text size="small" className="text-ui-fg-subtle">Gửi một mail về đơn ví dụ để xem mail có tới nơi không.</Text>
      </div>
      <div className="grid items-end gap-4 px-4 py-4 md:grid-cols-[1fr_1fr_auto] md:px-6">
        <Field id="mail-try-kind" label="Mail">
          <Select value={kind} onValueChange={(v) => setKind(v as Kind)}>
            <Select.Trigger id="mail-try-kind"><Select.Value /></Select.Trigger>
            <Select.Content>{view.kinds.map((k) => <Select.Item key={k.kind} value={k.kind}>{k.label}</Select.Item>)}</Select.Content>
          </Select>
        </Field>
        <Field id="mail-try-to" label="Gửi tới">
          <Input id="mail-try-to" type="email" placeholder="ban@gmail.com" value={to} onChange={(e) => { setTo(e.target.value); setResult(null) }} />
        </Field>
        <Button type="button" size="small" variant="secondary" className="w-fit" disabled={changed || !to.trim()} isLoading={busy} onClick={send}>Gửi thử</Button>
        {changed && <Text size="small" className="text-ui-fg-subtle md:col-span-3">Bấm Lưu trước rồi mới gửi thử được.</Text>}
        {result && <InlineTip className="md:col-span-3" label={result.ok ? "Đã gửi" : "Chưa gửi được"} variant={result.ok ? "success" : "error"}>{result.message}</InlineTip>}
      </div>
    </Container>
  )
}
