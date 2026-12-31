import { Text } from "@medusajs/ui"
import type { BoardItem, BoardJob, BoardOrder } from "../../lib/print-board"
import { PrintSide } from "./PrintSide"
import { TrackingLine } from "./TrackingLine"

const Row = ({ item, jobs, order }: { item?: BoardItem; jobs: BoardJob[]; order: BoardOrder }) => (
  <li className="flex flex-col gap-y-2">
    {item && (
      <div>
        <Text size="small" weight="plus">{item.title}</Text>
        <Text size="small" className="text-ui-fg-subtle">
          {[item.color, item.size && `Size ${item.size}`, `Số lượng ${item.quantity}`].filter(Boolean).join(" · ")}
        </Text>
      </div>
    )}
    {jobs.length > 0 ? (
      <div className="flex flex-wrap gap-3">
        {jobs.map((job) => <PrintSide key={job.id} job={job} orderStatus={order.status} />)}
      </div>
    ) : (
      <Text size="small" className="text-ui-fg-muted">Không có bản in</Text>
    )}
  </li>
)

/** The order's lines, each with the sides printed on it */
export function OrderPrints({ order, onChanged }: { order: BoardOrder; onChanged: () => void | Promise<void> }) {
  const known = new Set(order.items.map((i) => i.id))
  // Jobs made before lines were recorded, or whose line was edited away
  const loose = order.jobs.filter((j) => !j.order_item_id || !known.has(j.order_item_id))

  return (
    <div className="flex flex-col gap-y-3">
      <ul className="flex flex-wrap gap-x-8 gap-y-4">
        {order.items.map((item) => (
          <Row key={item.id} item={item} jobs={order.jobs.filter((j) => j.order_item_id === item.id)} order={order} />
        ))}
        {loose.length > 0 && <Row jobs={loose} order={order} />}
      </ul>
      <TrackingLine order={order} onChanged={onChanged} />
    </div>
  )
}
