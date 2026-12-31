import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { OrderActions } from "../components/print-orders/OrderActions"
import { OrderPrints } from "../components/print-orders/OrderPrints"
import { PaymentLines } from "../components/print-orders/PaymentLines"
import { PrintStatus } from "../components/print-orders/PrintStatus"
import { fetchBoardOrder, type BoardOrder } from "../lib/print-board"

const OrderPrintStatusWidget = ({ data }: DetailWidgetProps<AdminOrder>) => {
  const [order, setOrder] = useState<BoardOrder | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => (
    fetchBoardOrder(data.id)
      .then((o) => {
        setOrder(o)
        setError(null)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Không tải được trạng thái in"))
  ), [data.id])
  useEffect(() => {
    void load()
  }, [load])

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-x-3 px-6 py-4">
        <Heading level="h2">In áo</Heading>
        {order && (order.jobs.length > 0 || order.status === "waiting_payment") && <PrintStatus status={order.status} />}
      </div>
      <div className="flex flex-col gap-y-4 px-6 py-4">
        {error && (
          <div className="flex items-center justify-between gap-x-3">
            <Text size="small" className="text-ui-fg-error">{error}</Text>
            <Button size="small" variant="secondary" onClick={load}>Thử lại</Button>
          </div>
        )}
        {!order && !error && <Text size="small" className="text-ui-fg-subtle">Đang tải…</Text>}
        {order && <PaymentLines order={order} onChanged={load} withDelivery />}
        {order && order.jobs.length === 0 && (
          <Text size="small" className="text-ui-fg-subtle">Đơn này không có bản in nào.</Text>
        )}
        {order && order.jobs.length > 0 && (
          <>
            <OrderPrints order={order} onChanged={load} />
            <OrderActions order={order} onChanged={load} />
          </>
        )}
        <Link to="/print-orders" className="text-ui-fg-interactive w-fit text-sm">Xem tất cả đơn in</Link>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.side.after" })

export default OrderPrintStatusWidget
