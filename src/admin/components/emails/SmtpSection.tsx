import { useState } from "react"
import { Button, Container, Heading, InlineTip, Input, Select, Text } from "@medusajs/ui"
import { checkConnection, PRESET_INFO, SECURITY_LABEL, type Answer, type Preset, type Security, type Smtp } from "../../lib/emails"
import { Field } from "../payments/Field"

type Props = {
  smtp: Smtp
  password: string
  /** How the stored password ends. Null once the account on screen is another one */
  stored: string | null
  onChange: (part: Partial<Smtp>) => void
  onPassword: (password: string) => void
}

/** Which service sends the emails, and the account there */
export function SmtpSection({ smtp, password, stored, onChange, onPassword }: Props) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Answer | null>(null)
  const info = PRESET_INFO[smtp.preset]

  function edit(part: Partial<Smtp>) {
    setResult(null)
    onChange(part)
  }
  function choose(preset: Preset) {
    const { smtp: known, user } = PRESET_INFO[preset]
    // A password typed for one company must never be sent to another
    onPassword("")
    edit({ preset, ...(known ?? { host: "", port: 587, security: "starttls" as const }), user: user.fixed ?? "" })
  }
  async function check() {
    setBusy(true)
    setResult(await checkConnection(smtp, password).catch((e: unknown) => ({ ok: false, message: e instanceof Error ? e.message : "Không kiểm tra được" })))
    setBusy(false)
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Dịch vụ gửi mail</Heading>
        <Text size="small" className="text-ui-fg-subtle">Mail đi qua tài khoản của cửa hàng ở một trong các dịch vụ này.</Text>
      </div>
      <div className="flex flex-col gap-y-4 px-4 py-4 md:px-6">
        <div className="md:w-1/2 md:pr-2">
          <Field id="mail-preset" label="Dịch vụ">
            <Select value={smtp.preset} onValueChange={(v) => choose(v as Preset)}>
              <Select.Trigger id="mail-preset"><Select.Value /></Select.Trigger>
              <Select.Content>
                {Object.entries(PRESET_INFO).map(([id, p]) => <Select.Item key={id} value={id}>{p.label}</Select.Item>)}
              </Select.Content>
            </Select>
          </Field>
        </div>
        <div>
          <ol className="text-ui-fg-subtle txt-small list-decimal space-y-1 pl-5">
            {info.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          {info.url && (
            <Text size="small" className="mt-2">
              Mở <a className="text-ui-fg-interactive" href={info.url} target="_blank" rel="noreferrer">{new URL(info.url).host}</a>
            </Text>
          )}
          {info.note && <Text size="small" className="text-ui-fg-subtle mt-2">{info.note}</Text>}
        </div>
      </div>
      <div className="grid gap-4 px-4 py-4 md:grid-cols-2 md:px-6">
        {info.smtp === null && (
          <>
            <Field id="mail-host" label="Máy chủ SMTP">
              <Input id="mail-host" autoComplete="off" spellCheck={false} placeholder="smtp.nhacungcap.vn" value={smtp.host} onChange={(e) => edit({ host: e.target.value.trim() })} />
            </Field>
            <div className="grid grid-cols-[6rem_1fr] gap-x-3">
              <Field id="mail-port" label="Cổng">
                <Input id="mail-port" inputMode="numeric" value={smtp.port ? String(smtp.port) : ""} onChange={(e) => edit({ port: Number(e.target.value.replace(/\D/g, "").slice(0, 5)) })} />
              </Field>
              <Field id="mail-security" label="Bảo mật">
                <Select value={smtp.security} onValueChange={(v) => edit({ security: v as Security })}>
                  <Select.Trigger id="mail-security"><Select.Value /></Select.Trigger>
                  <Select.Content>
                    {Object.entries(SECURITY_LABEL).map(([id, label]) => <Select.Item key={id} value={id}>{label}</Select.Item>)}
                  </Select.Content>
                </Select>
              </Field>
            </div>
          </>
        )}
        {!info.user.fixed && (
          <Field id="mail-user" label={info.user.label}>
            <Input id="mail-user" autoComplete="off" spellCheck={false} placeholder={info.user.placeholder} value={smtp.user} onChange={(e) => edit({ user: e.target.value.trim() })} />
          </Field>
        )}
        <Field id="mail-password" label={info.password} hint="Được mã hoá khi lưu và không hiện lại.">
          <Input
            id="mail-password" type="password" autoComplete="new-password" spellCheck={false} value={password}
            placeholder={stored ? `Đã lưu, kết thúc bằng ${stored.replace(/^•+/, "") || "…"}` : "Chưa có"}
            onChange={(e) => { onPassword(e.target.value); setResult(null) }}
          />
        </Field>
      </div>
      <div className="flex flex-col gap-y-3 px-4 py-4 md:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="small" variant="secondary" isLoading={busy} disabled={!smtp.host || !smtp.port} onClick={check}>Kiểm tra kết nối</Button>
          <Text size="small" className="text-ui-fg-subtle">Chỉ đăng nhập thử, không gửi mail nào.</Text>
        </div>
        {result && <InlineTip label={result.ok ? "Được" : "Chưa được"} variant={result.ok ? "success" : "error"}>{result.message}</InlineTip>}
      </div>
    </Container>
  )
}
