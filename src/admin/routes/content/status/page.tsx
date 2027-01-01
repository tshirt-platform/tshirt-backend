import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Input, Label, Switch, Text } from "@medusajs/ui"
import { Row, TextField } from "../../../components/content/fields"
import { Card, Shell } from "../../../components/content/Shell"
import { useGroups } from "../../../components/content/useGroups"

const GROUPS = ["status", "delivery"] as const
const USUAL = { min_days: 3, max_days: 5 }
const SUGGESTION = "Cửa hàng nghỉ tới hết ngày …, bạn quay lại đặt sau nhé."

const Days = ({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }) => (
  <div className="flex items-center gap-x-2">
    <Label htmlFor={id} size="small">{label}</Label>
    <div className="w-14"><Input id={id} inputMode="numeric" value={String(value)} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 2)))} /></div>
  </div>
)

const StatusPage = () => {
  const { draft, change, view, ...editing } = useGroups(GROUPS)
  const open = view?.groups.status.open
  return (
    <Shell
      title="Mở bán và giao hàng"
      text="Khách có đặt hàng được không, và bao lâu thì nhận được áo."
      editing={{ ...editing, ready: draft !== null }}
      actions={open === undefined ? null : <Badge color={open ? "green" : "orange"}>{open ? "Đang nhận đơn" : "Đang ngừng nhận đơn"}</Badge>}
    >
      {draft && (
        <>
          <Card title="Trạng thái mở bán">
            <Row title="Nhận đơn hàng" htmlFor="shop-open" text="Khi tắt, khách vẫn xem, thiết kế và lưu được, nhưng không đặt hàng được. Đơn đã đặt không bị ảnh hưởng.">
              <Switch id="shop-open" className="shrink-0" checked={draft.status.open} onCheckedChange={(v) => change("status", { open: v })} />
            </Row>
            {!draft.status.open && (
              <>
                <TextField label="Lời nhắn cho khách" max={300} rows={2} value={draft.status.notice} onChange={(notice) => change("status", { notice })} placeholder={SUGGESTION} hint="Hiện trên trang cửa hàng khi đang ngừng nhận đơn. Nên ghi khi nào mở lại." />
                {!draft.status.notice && <div><Button size="small" variant="secondary" onClick={() => change("status", { notice: SUGGESTION })}>Dùng câu gợi ý</Button></div>}
              </>
            )}
          </Card>
          <Card title="Thời gian giao hàng" text="Hiện ở trang sản phẩm và trang theo dõi đơn, tính từ ngày đặt.">
            <Row title="Hẹn ngày giao" htmlFor="promise" text="Khi tắt, trang cửa hàng không nhắc tới ngày nhận hàng.">
              <Switch id="promise" className="shrink-0" checked={draft.delivery.promised !== null} onCheckedChange={(v) => change("delivery", { promised: v ? (view?.groups.delivery.promised ?? USUAL) : null })} />
            </Row>
            {draft.delivery.promised && (
              <div className="flex flex-wrap items-center gap-3">
                <Days id="days-min" label="Từ" value={draft.delivery.promised.min_days} onChange={(min_days) => change("delivery", { promised: { ...USUAL, ...draft.delivery.promised, min_days } })} />
                <Days id="days-max" label="đến" value={draft.delivery.promised.max_days} onChange={(max_days) => change("delivery", { promised: { ...USUAL, ...draft.delivery.promised, max_days } })} />
                <Text size="small">ngày làm việc</Text>
              </div>
            )}
          </Card>
        </>
      )}
    </Shell>
  )
}

export const config = defineRouteConfig({ label: "Mở bán, giao hàng", rank: 2 })

export default StatusPage
