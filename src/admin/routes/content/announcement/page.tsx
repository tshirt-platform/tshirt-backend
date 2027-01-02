import { useMemo } from "react"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Input, Switch, Text } from "@medusajs/ui"
import { announcementState } from "../../../../lib/site/announcement"
import { Row, TextField } from "../../../components/content/fields"
import { HrefField } from "../../../components/content/HrefField"
import { Card, Shell } from "../../../components/content/Shell"
import { useGroups } from "../../../components/content/useGroups"
import { Field } from "../../../components/payments/Field"
import { fromField, STATES, toField } from "../../../lib/announcement"
import { placesOf } from "../../../lib/places"

const GROUPS = ["announcement"] as const

type WhenProps = { id: string; label: string; hint: string; value: string | null; onChange: (at: string | null) => void }

const When = ({ id, label, hint, value, onChange }: WhenProps) => (
  <Field id={id} label={label} hint={hint}>
    <Input id={id} type="datetime-local" value={toField(value)} onChange={(e) => onChange(fromField(e.target.value))} />
  </Field>
)

const AnnouncementPage = () => {
  const { draft, change, view, ...editing } = useGroups(GROUPS)
  const places = useMemo(() => (view ? placesOf(view) : []), [view])
  const now = view && STATES[announcementState(view.groups.announcement)]
  const a = draft?.announcement
  const set = (part: Partial<NonNullable<typeof a>>) => change("announcement", part)
  return (
    <Shell
      title="Băng báo"
      text="Một dòng chữ trên đầu mọi trang của cửa hàng, trừ trang đang vẽ áo."
      editing={{ ...editing, ready: draft !== null }}
      actions={now && <Badge color={now.color}>{now.text}</Badge>}
    >
      {a && (
        <>
          <Card title="Nội dung">
            <Row title="Hiện băng báo" htmlFor="bar-on" text="Khi cửa hàng ngừng nhận đơn, băng này nhường chỗ cho lời nhắn đóng cửa.">
              <Switch id="bar-on" className="shrink-0" checked={a.on} onCheckedChange={(on) => set({ on })} />
            </Row>
            <TextField label="Chữ trên băng" max={160} rows={2} value={a.text} onChange={(text) => set({ text: text.replace(/[\r\n]+/g, " ") })} placeholder="Tết này giảm 10% cả đơn, nhập mã TET10" hint="Nên dưới 60 ký tự để vừa hai dòng trên điện thoại. Mã giảm giá phải tạo riêng trong Promotions." />
            <TextField label="Chữ của link" max={40} value={a.link_label} onChange={(link_label) => set({ link_label })} placeholder="Chọn áo" hint="Để trống nếu không cần link." />
            {(a.link_label || a.link_href) && <HrefField optional label="Link dẫn tới" value={a.link_href} places={places} onChange={(link_href) => set({ link_href })} />}
          </Card>
          <Card title="Thời gian" text="Theo giờ Việt Nam. Để trống là hiện ngay, hoặc hiện tới khi bạn tắt.">
            <div className="grid gap-4 sm:grid-cols-2">
              <When id="bar-from" label="Bắt đầu hiện" hint="Trống: hiện ngay khi bật." value={a.starts_at} onChange={(starts_at) => set({ starts_at })} />
              <When id="bar-until" label="Ngừng hiện" hint="Nên trùng ngày kết thúc của chiến dịch." value={a.ends_at} onChange={(ends_at) => set({ ends_at })} />
            </div>
            <Text size="small" className="text-ui-fg-subtle">Băng báo không tự bật hay tắt mã giảm giá. Ngày của mã đặt trong Promotions &gt; Campaigns.</Text>
          </Card>
        </>
      )}
    </Shell>
  )
}

export const config = defineRouteConfig({ label: "Băng báo", rank: 3 })

export default AnnouncementPage
