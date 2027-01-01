import { useState } from "react"
import { Badge, Button, Container, Heading, Input, Label, Switch, Text } from "@medusajs/ui"
import type { EmailSettings, EmailSettingsView, Kind, KindSetting } from "../../lib/emails"
import { KindEditor } from "./KindEditor"

type Props = {
  view: EmailSettingsView
  draft: EmailSettings
  onChange: (part: Partial<EmailSettings>) => void
  onKind: (kind: Kind, part: Partial<KindSetting>) => void
}

/** One row per email: on or off, and its text */
export function KindsSection({ view, draft, onChange, onKind }: Props) {
  const [open, setOpen] = useState<Kind | null>(null)
  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Các mail</Heading>
        <Text size="small" className="text-ui-fg-subtle">Mỗi mail chỉ gửi một lần cho một đơn. Những gì xảy ra trước lúc bật thì không gửi lại.</Text>
      </div>
      {view.kinds.map((info) => {
        const own = draft.kinds[info.kind]
        const editing = open === info.kind
        return (
          <div key={info.kind} className="flex flex-col gap-y-4 px-4 py-4 md:px-6">
            <div className="flex items-start justify-between gap-x-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Label htmlFor={`mail-kind-${info.kind}`} size="small" weight="plus">{info.label}</Label>
                  {(own.subject ?? own.body) !== null && <Badge size="2xsmall" color="blue">Đã sửa</Badge>}
                </div>
                <Text size="small" className="text-ui-fg-subtle">{info.when}</Text>
              </div>
              <div className="flex shrink-0 items-center gap-x-3">
                <Button
                  type="button" size="small" variant="transparent" aria-expanded={editing} aria-label={`${editing ? "Đóng" : "Sửa"} nội dung mail ${info.label}`}
                  onClick={() => setOpen(editing ? null : info.kind)}
                >
                  {editing ? "Đóng" : "Nội dung"}
                </Button>
                <Switch id={`mail-kind-${info.kind}`} checked={own.on} onCheckedChange={(on) => onKind(info.kind, { on })} />
              </div>
            </div>
            {info.kind === "transfer_reminder" && own.on && (
              <div className="flex items-center gap-x-2">
                <Label htmlFor="mail-reminder" size="small" className="whitespace-nowrap">Nhắc sau</Label>
                <div className="w-16 shrink-0">
                  <Input
                    id="mail-reminder" inputMode="numeric" value={draft.reminder_hours ? String(draft.reminder_hours) : ""}
                    onChange={(e) => onChange({ reminder_hours: Number(e.target.value.replace(/\D/g, "").slice(0, 3)) })}
                  />
                </div>
                <Text size="small">giờ kể từ lúc đặt</Text>
              </div>
            )}
            {editing && <KindEditor info={info} value={own} onChange={(part) => onKind(info.kind, part)} />}
          </div>
        )
      })}
    </Container>
  )
}
