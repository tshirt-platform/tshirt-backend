import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Input, Label, Switch, Text } from "@medusajs/ui"
import { Row, TextField } from "../../../components/content/fields"
import { Card, Shell } from "../../../components/content/Shell"
import { useGroups } from "../../../components/content/useGroups"

const GROUPS = ["status", "delivery", "selling"] as const
const USUAL = { min_days: 3, max_days: 5 }
const SUGGESTION = "Cửa hàng nghỉ tới hết ngày …, bạn quay lại đặt sau nhé."

type NumberProps = { id: string; label: string; value: number; onChange: (n: number) => void; digits?: number }

const NumberField = ({ id, label, value, onChange, digits = 2 }: NumberProps) => (
  <div className="flex items-center gap-x-2">
    <Label htmlFor={id} size="small">{label}</Label>
    <div className={digits > 2 ? "w-20" : "w-14"}><Input id={id} inputMode="numeric" value={String(value)} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, digits)))} /></div>
  </div>
)

const StatusPage = () => {
  const { draft, change, view, ...editing } = useGroups(GROUPS)
  const open = view?.groups.status.open
  return (
    <Shell
      title="Mở bán và giao hàng"
      text="Cửa hàng có nhận đơn không, giao trong bao lâu, và khách đặt được bao nhiêu."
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
                <NumberField id="days-min" label="Từ" value={draft.delivery.promised.min_days} onChange={(min_days) => change("delivery", { promised: { ...USUAL, ...draft.delivery.promised, min_days } })} />
                <NumberField id="days-max" label="đến" value={draft.delivery.promised.max_days} onChange={(max_days) => change("delivery", { promised: { ...USUAL, ...draft.delivery.promised, max_days } })} />
                <Text size="small">ngày làm việc</Text>
              </div>
            )}
          </Card>
          <Card title="Đặt hàng" text="Giới hạn trên trang cửa hàng.">
            <NumberField id="max-quantity" label="Số lượng tối đa của một món trong giỏ" digits={5} value={draft.selling.max_quantity} onChange={(max_quantity) => change("selling", { max_quantity })} />
            <NumberField id="per-page" label="Số sản phẩm trên một trang danh sách" value={draft.selling.per_page} onChange={(per_page) => change("selling", { per_page })} />
          </Card>
          <Card title="Tiền in thêm" text="Cộng vào giá mỗi cái. Để 0 là không thu. Giỏ hàng đang mở của khách cũng theo mức mới.">
            <NumberField id="second-side" label="In thêm mặt thứ hai (₫)" digits={8} value={draft.selling.second_side_fee} onChange={(second_side_fee) => change("selling", { second_side_fee })} />
            <NumberField id="name-fee" label="In tên hoặc số riêng từng người (₫)" digits={8} value={draft.selling.name_fee} onChange={(name_fee) => change("selling", { name_fee })} />
          </Card>
          <Card title="Đặt theo nhóm" text="Áo gia đình, áo lớp, áo đội, hoặc một thiết kế nhiều size.">
            <NumberField id="max-group" label="Số áo tối đa của một nhóm" digits={3} value={draft.selling.max_group} onChange={(max_group) => change("selling", { max_group })} />
            <NumberField id="deposit-from" label="Phải chuyển khoản hoặc đặt cọc từ bao nhiêu cái" digits={5} value={draft.selling.group_deposit_from} onChange={(group_deposit_from) => change("selling", { group_deposit_from })} />
            <Text size="small" className="text-ui-fg-subtle">Để 0 thì nhóm nào cũng được trả tiền khi nhận hàng. Chỉ có tác dụng khi bạn đã bật chuyển khoản trong Cài đặt &gt; Thanh toán.</Text>
          </Card>
        </>
      )}
    </Shell>
  )
}

export const config = defineRouteConfig({ label: "Mở bán, giao hàng", rank: 2 })

export default StatusPage
