import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, InlineTip, Label, Skeleton, Switch, Text } from "@medusajs/ui"
import { FailedSection } from "../../../components/emails/FailedSection"
import { KindsSection } from "../../../components/emails/KindsSection"
import { SenderSection } from "../../../components/emails/SenderSection"
import { SmtpSection } from "../../../components/emails/SmtpSection"
import { TrySection } from "../../../components/emails/TrySection"
import { useEmailSettings } from "../../../components/emails/useEmailSettings"

const EmailSettingsPage = () => {
  const { view, draft, password, error, refusal, saving, changed, load, change, changeSmtp, changeKind, setPassword, save } = useEmailSettings()
  const sameAccount = view !== null && draft !== null && view.settings.smtp.host === draft.smtp.host && view.settings.smtp.user === draft.smtp.user

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex items-start justify-between gap-x-4 px-4 py-4 md:px-6">
        <div>
          <Heading level="h1">Email</Heading>
          <Label htmlFor="mail-enabled" size="small" className="text-ui-fg-subtle">
            Tự báo cho khách khi đơn có tin mới, và báo cho cửa hàng khi có đơn. Khi tắt, không mail nào được gửi.
          </Label>
        </div>
        {draft && <Switch className="shrink-0" id="mail-enabled" checked={draft.enabled} onCheckedChange={(enabled) => change({ enabled })} />}
      </Container>

      {error && (
        <Container className="flex items-center justify-between gap-x-3 px-4 py-4 md:px-6">
          <Text size="small" className="text-ui-fg-error">{error}</Text>
          <Button size="small" variant="secondary" onClick={load}>Thử lại</Button>
        </Container>
      )}
      {!view && !error && [1, 2, 3].map((n) => <Skeleton key={n} className="h-48 w-full rounded-lg" />)}
      {view && draft && (
        <>
          {view.locked && (
            <InlineTip label="Không mở được mật khẩu đã lưu" variant="error">
              Máy chủ đã đổi khoá mã hoá nên không đọc được mật khẩu cũ. Mail đang tạm ngừng. Hãy nhập lại mật khẩu rồi bấm Lưu.
            </InlineTip>
          )}
          {view.failed > 0 && <FailedSection />}
          <SmtpSection smtp={draft.smtp} password={password} stored={sameAccount ? view.password : null} onChange={changeSmtp} onPassword={setPassword} />
          <SenderSection view={view} draft={draft} onChange={change} />
          <KindsSection view={view} draft={draft} onChange={change} onKind={changeKind} />
          <TrySection view={view} changed={changed} />
          {changed && (
            <div className="bg-ui-bg-base shadow-elevation-card-rest sticky bottom-3 flex flex-col gap-y-2 rounded-lg px-4 py-3 md:px-6">
              {refusal && <Text role="alert" size="small" className="text-ui-fg-error">{refusal}</Text>}
              <div className="flex items-center justify-end gap-x-3">
                <Text size="small" className="text-ui-fg-subtle">Có thay đổi chưa lưu</Text>
                <Button size="small" isLoading={saving} onClick={save}>Lưu</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Email" })

export default EmailSettingsPage
