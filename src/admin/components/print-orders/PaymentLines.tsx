import { useState } from "react"
import { Button, Text, toast } from "@medusajs/ui"
import { PLAN_LABEL } from "../../../lib/transfer/plans"
import { confirmReceived, confirmReturned, formatDate, formatMoney, type BoardOrder } from "../../lib/print-board"
import { MoneyPrompt } from "./MoneyPrompt"

type Props = {
  order: BoardOrder
  onChanged: () => void | Promise<void>
  /** The order's own page does not say elsewhere what the courier collects */
  withDelivery?: boolean
}

const Line = ({ label, value }: { label: string; value: string }) => (
  <Text size="small">
    <span className="text-ui-fg-subtle">{label}: </span>
    <span className="font-medium">{value}</span>
  </Text>
)

/** Where the money of an order paid by transfer stands, and the two things only a person can say about it */
export function PaymentLines({ order, onChanged, withDelivery }: Props) {
  const [asking, setAsking] = useState<"received" | "returned" | null>(null)
  const p = order.payment
  if (!p) return null
  const money = (n: number) => formatMoney(n, order.currency_code)

  async function save(amount: number, note: string) {
    try {
      if (asking === "received") await confirmReceived(order.id, amount, note)
      else await confirmReturned(order.id, amount, note)
      toast.success(`Đơn #${order.display_id}: ${asking === "received" ? "đã ghi nhận tiền" : "đã ghi là trả lại khách"}`)
      setAsking(null)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không lưu được")
    } finally {
      await onChanged()
    }
  }

  return (
    <div className="mt-1 flex flex-col gap-y-1" data-payment={p.waiting ? "waiting" : "settled"}>
      <Text size="small" weight="plus">{PLAN_LABEL[p.plan]}</Text>
      {p.waiting && <Line label="Cần chuyển trước khi in" value={money(p.due)} />}
      <Line label="Đã nhận" value={money(p.received)} />
      {p.waiting && p.received > 0 && <Line label="Còn thiếu" value={money(p.missing)} />}
      {withDelivery && !order.order_canceled && <Line label="Thu khi giao" value={money(p.on_delivery)} />}
      {p.waiting && <Line label="Mã trong nội dung chuyển khoản" value={p.code} />}
      {p.confirmed && (
        <Text size="small" className="text-ui-fg-subtle break-words">
          {p.confirmed.by} xác nhận tay lúc {formatDate(p.confirmed.at)}: {p.confirmed.note}
        </Text>
      )}
      {p.returned > 0 && <Line label="Đã trả lại khách" value={`${money(p.returned)} (${p.returned_note ?? ""})`} />}
      {p.to_return > 0 && (
        <Text size="small" className="text-ui-fg-error">
          Phải trả lại khách {money(p.to_return)}. Hệ thống không tự trả, bạn cần tự chuyển khoản cho khách.
        </Text>
      )}
      {p.unrecorded > 0 && (
        <Text size="small" className="text-ui-fg-error">
          {money(p.unrecorded)} đã nhận nhưng chưa ghi được vào phần thanh toán của Medusa. Vẫn in và giao bình thường theo số ở đây. Hệ thống tự thử lại mỗi 15 phút.
        </Text>
      )}
      <div className="flex flex-wrap gap-2 pt-1 empty:hidden">
        {p.waiting && (
          <Button size="small" variant="secondary" onClick={() => setAsking("received")}>Đã nhận được tiền</Button>
        )}
        {p.to_return > 0 && (
          <Button size="small" variant="secondary" onClick={() => setAsking("returned")}>Đã trả lại khách</Button>
        )}
      </div>
      {asking === "received" && (
        <MoneyPrompt
          title={`Đơn #${order.display_id}: đã nhận được tiền?`}
          description="Chỉ xác nhận khi đã thấy tiền trong tài khoản. Đơn sẽ được phép in, và tên bạn được ghi lại."
          amountLabel="Tổng tiền đã nhận cho đơn này"
          amount={p.due}
          editable
          notePlaceholder="Ví dụ: đã thấy trên app ngân hàng, 10h15"
          submitLabel="Đã nhận được tiền"
          onClose={() => setAsking(null)}
          onSave={save}
        />
      )}
      {asking === "returned" && (
        <MoneyPrompt
          title={`Đơn #${order.display_id}: đã trả lại khách?`}
          description="Nút này chỉ ghi lại. Hãy tự chuyển khoản cho khách trước rồi mới bấm."
          amountLabel="Số tiền đã trả"
          amount={p.to_return}
          notePlaceholder="Ví dụ: chuyển lại Vietcombank, mã FT123"
          submitLabel="Đã trả lại khách"
          onClose={() => setAsking(null)}
          onSave={save}
        />
      )}
    </div>
  )
}
