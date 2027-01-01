import { useState } from "react"
import { Button, Container, Heading, InlineTip, Input, Select, Text } from "@medusajs/ui"
import { checkKey, dollars, printCm, type AiPictureSettings, type CheckResult, type ServiceView } from "../../lib/ai-pictures"
import { Field } from "../payments/Field"

type Props = {
  services: ServiceView[]
  draft: AiPictureSettings
  keyText: string
  onChange: (part: Partial<AiPictureSettings>) => void
  onService: (id: string) => void
  onKey: (key: string) => void
}

/** Which company draws the pictures, how large, and the key to its account */
export function ServiceSection({ services, draft, keyText, onChange, onService, onKey }: Props) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<CheckResult | null>(null)
  const service = services.find((s) => s.id === draft.provider) ?? services[0]

  async function check() {
    setBusy(true)
    setResult(await checkKey(service.id, keyText).catch((e: unknown) => ({
      ok: false, message: e instanceof Error ? e.message : "Không kiểm tra được",
    })))
    setBusy(false)
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Dịch vụ vẽ ảnh</Heading>
        <Text size="small" className="text-ui-fg-subtle">Dịch vụ tính tiền theo từng ảnh vào tài khoản của cửa hàng ở bên đó.</Text>
      </div>
      <div className="grid gap-4 px-4 py-4 md:grid-cols-2 md:px-6">
        <Field id="ai-service" label="Dịch vụ">
          <Select value={service.id} onValueChange={(id) => { onService(id); setResult(null) }}>
            <Select.Trigger id="ai-service"><Select.Value /></Select.Trigger>
            <Select.Content>
              {services.map((s) => <Select.Item key={s.id} value={s.id}>{s.label}</Select.Item>)}
            </Select.Content>
          </Select>
        </Field>
        <Field id="ai-quality" label="Chất lượng" hint="Khách chỉ nhận ảnh nhỏ. Ảnh được đặt in sẽ tự làm nét khi bạn tải gói in.">
          <Select value={draft.quality} onValueChange={(quality) => onChange({ quality })}>
            <Select.Trigger id="ai-quality"><Select.Value /></Select.Trigger>
            <Select.Content>
              {service.qualities.map((q) => (
                <Select.Item key={q.id} value={q.id}>{q.label}: in nét tới {printCm(q.pixels)} cm, {dollars(q.usd)}/ảnh</Select.Item>
              ))}
            </Select.Content>
          </Select>
        </Field>
        <div className="md:col-span-2">
          <Field
            id="ai-key" label="Khoá API"
            hint={service.key_url
              ? <>Tạo khoá tại <a className="text-ui-fg-interactive" href={service.key_url} target="_blank" rel="noreferrer">{new URL(service.key_url).host}</a>. Khoá được mã hoá khi lưu và không hiện lại.</>
              : "Khoá được mã hoá khi lưu và không hiện lại."}
          >
            <div className="flex items-center gap-x-2">
              <div className="min-w-0 flex-1">
                <Input
                  id="ai-key" type="password" autoComplete="new-password" spellCheck={false} value={keyText}
                  placeholder={service.key ? `Đã lưu, kết thúc bằng ${service.key.replace(/^•+/, "…")}` : "Chưa có"}
                  onChange={(e) => { onKey(e.target.value); setResult(null) }}
                />
              </div>
              <Button type="button" size="small" variant="secondary" isLoading={busy} disabled={!keyText.trim() && !service.key} onClick={check}>
                Thử khoá
              </Button>
            </div>
          </Field>
        </div>
        {result && (
          <div className="md:col-span-2">
            <InlineTip label={result.ok ? "Được" : "Chưa được"} variant={result.ok ? "success" : "error"}>{result.message}</InlineTip>
          </div>
        )}
      </div>
    </Container>
  )
}
