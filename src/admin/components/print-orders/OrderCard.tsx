import { Link } from "react-router-dom"
import { Badge, Container, Text } from "@medusajs/ui"
import { discountLabel } from "../../../lib/discounts/order"
import { formatDate, formatMoney, type BoardOrder } from "../../lib/print-board"
import { OrderActions } from "./OrderActions"
import { OrderPrints } from "./OrderPrints"
import { PaymentLines } from "./PaymentLines"
import { PrintStatus } from "./PrintStatus"

export function OrderCard({ order, onChanged }: { order: BoardOrder; onChanged: () => void | Promise<void> }) {
  const { customer } = order
  return (
    <Container className="divide-y p-0" data-order={order.display_id}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 md:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link to={`/orders/${order.id}`} className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover font-medium">
            Đơn #{order.display_id}
          </Link>
          <Text size="small" className="text-ui-fg-subtle">{formatDate(order.created_at)}</Text>
          <PrintStatus status={order.status} />
          {order.order_canceled && <Badge size="2xsmall" color="red">Đơn hàng đã huỷ</Badge>}
        </div>
        <OrderActions order={order} onChanged={onChanged} />
      </div>

      <div className="grid gap-4 px-4 py-4 md:grid-cols-[minmax(0,1fr)_280px] md:gap-8 md:px-6">
        <OrderPrints order={order} onChanged={onChanged} />
        <div className="flex flex-col gap-y-1">
          <Text size="small" weight="plus">{customer.name || "Khách chưa ghi tên"}</Text>
          {customer.phone && (
            <a href={`tel:${customer.phone}`} className="text-ui-fg-interactive w-fit text-sm">{customer.phone}</a>
          )}
          <Text size="small" className="text-ui-fg-subtle">{customer.address || "Chưa có địa chỉ"}</Text>
          {customer.email && <Text size="small" className="text-ui-fg-subtle break-all">{customer.email}</Text>}
          {/* Medusa brings the total of a cancelled order down to zero, which would only confuse here */}
          {(!order.order_canceled || order.total > 0) && (
            <Text size="small" className="mt-2">
              <span className="text-ui-fg-subtle">{order.cod_total === null ? "Tổng đơn: " : "Thu hộ (COD): "}</span>
              <span className="font-medium">{formatMoney(order.cod_total ?? order.total, order.currency_code)}</span>
            </Text>
          )}
          {order.discounts.map((d) => (
            <Text key={d.code} size="small" className="text-ui-fg-subtle break-words">
              {discountLabel(d)}: -{formatMoney(d.amount, order.currency_code)}
            </Text>
          ))}
          {order.cod_total === null && order.status !== "cancelled" && (
            <Text size="small" className="text-ui-fg-subtle">Không cần thu tiền khi giao</Text>
          )}
          <PaymentLines order={order} onChanged={onChanged} />
        </div>
      </div>
    </Container>
  )
}
