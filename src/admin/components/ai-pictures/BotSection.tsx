import { Container, Heading, Input, Text } from "@medusajs/ui"
import type { AiPictureSettings } from "../../lib/ai-pictures"
import { Field } from "../payments/Field"

type Props = {
  /** How the stored secret ends */
  stored: string | null
  draft: AiPictureSettings
  secret: string
  onChange: (part: Partial<AiPictureSettings>) => void
  onSecret: (secret: string) => void
}

const DASHBOARD = "https://dash.cloudflare.com/?to=/:account/turnstile"

/** The two keys of Cloudflare Turnstile, which tells people from programs */
export function BotSection({ stored, draft, secret, onChange, onSecret }: Props) {
  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Chặn bot</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Cloudflare Turnstile kiểm tra người bấm có phải là máy không. Miễn phí, khách thường không thấy gì. Tạo hai khoá
          tại <a className="text-ui-fg-interactive" href={DASHBOARD} target="_blank" rel="noreferrer">dash.cloudflare.com</a>,
          nhập tên miền cửa hàng. Xoá Site key để tắt.
        </Text>
      </div>
      <div className="grid gap-4 px-4 py-4 md:grid-cols-2 md:px-6">
        <Field id="ai-bot-site" label="Site key">
          <Input
            id="ai-bot-site" autoComplete="off" spellCheck={false} value={draft.bot_site_key} placeholder="Chưa bật"
            onChange={(e) => onChange({ bot_site_key: e.target.value.trim() })}
          />
        </Field>
        <Field id="ai-bot-secret" label="Secret key" hint="Được mã hoá khi lưu và không hiện lại.">
          <Input
            id="ai-bot-secret" type="password" autoComplete="new-password" spellCheck={false} value={secret}
            placeholder={stored ? `Đã lưu, kết thúc bằng ${stored.replace(/^•+/, "…")}` : "Chưa có"}
            onChange={(e) => onSecret(e.target.value)}
          />
        </Field>
      </div>
    </Container>
  )
}
