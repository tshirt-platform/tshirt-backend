import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, InlineTip, Label, Skeleton, Switch, Text } from "@medusajs/ui"
import { BotSection } from "../../../components/ai-pictures/BotSection"
import { LimitsSection } from "../../../components/ai-pictures/LimitsSection"
import { ServiceSection } from "../../../components/ai-pictures/ServiceSection"
import { useAiPictureSettings } from "../../../components/ai-pictures/useAiPictureSettings"

const AiPictureSettingsPage = () => {
  const { view, draft, key, botSecret, error, saving, changed, load, change, changeService, setKey, setBotSecret, save } = useAiPictureSettings()
  const none = view?.providers.length === 0

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex items-start justify-between gap-x-4 px-4 py-4 md:px-6">
        <div>
          <Heading level="h1">Tạo ảnh AI</Heading>
          <Label htmlFor="ai-enabled" size="small" className="text-ui-fg-subtle">
            Khách tả hình muốn có, máy vẽ vài ảnh để chọn rồi đặt lên áo. Khi tắt, khách không thấy công cụ này.
          </Label>
        </div>
        {draft && !none && (
          <Switch className="shrink-0" id="ai-enabled" checked={draft.enabled} onCheckedChange={(enabled) => change({ enabled })} />
        )}
      </Container>

      {error && (
        <Container className="flex items-center justify-between gap-x-3 px-4 py-4 md:px-6">
          <Text size="small" className="text-ui-fg-error">{error}</Text>
          <Button size="small" variant="secondary" onClick={load}>Thử lại</Button>
        </Container>
      )}
      {!view && !error && [1, 2].map((n) => <Skeleton key={n} className="h-48 w-full rounded-lg" />)}
      {none && <InlineTip label="Chưa dùng được" variant="info">Bản này chưa nối với dịch vụ vẽ ảnh nào.</InlineTip>}
      {view && draft && !none && (
        <>
          {view.locked && (
            <InlineTip label="Không mở được khoá đã lưu" variant="error">
              Máy chủ đã đổi khoá mã hoá nên không đọc được khoá API cũ. Công cụ đang tạm nghỉ. Hãy dán lại khoá rồi bấm Lưu.
            </InlineTip>
          )}
          {view.problem && <InlineTip label="Lần tạo ảnh gần nhất bị lỗi" variant="error">{view.problem}</InlineTip>}
          <ServiceSection services={view.providers} draft={draft} keyText={key} onChange={change} onService={changeService} onKey={setKey} />
          <LimitsSection view={view} draft={draft} onChange={change} />
          <BotSection stored={view.bot_secret} draft={draft} secret={botSecret} onChange={change} onSecret={setBotSecret} />
          {changed && (
            <div className="bg-ui-bg-base shadow-elevation-card-rest sticky bottom-3 flex items-center justify-end gap-x-3 rounded-lg px-4 py-3 md:px-6">
              <Text size="small" className="text-ui-fg-subtle">Có thay đổi chưa lưu</Text>
              <Button size="small" isLoading={saving} onClick={save}>Lưu</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Tạo ảnh AI" })

export default AiPictureSettingsPage
