import { useState } from "react"
import { Button, Text } from "@medusajs/ui"
import { groupTitle, wearerText } from "../../../modules/print-order/group-words"
import type { BoardItem, BoardJob, BoardOrder } from "../../lib/print-board"
import { PrintSide } from "./PrintSide"
import { TrackingLine } from "./TrackingLine"
import { WholeOrder } from "./WholeOrder"

/** So many pieces of a group are shown at once; the others are one click away */
const SHOWN = 4

const Row = ({ item, jobs, order }: { item?: BoardItem; jobs: BoardJob[]; order: BoardOrder }) => (
  <li className="flex flex-col gap-y-2">
    {item && (
      <div>
        {item.group && <Text size="small" weight="plus">{[`${item.group.no}.`, wearerText(item.group)].join(" ")}</Text>}
        <Text size="small" weight={item.group ? "regular" : "plus"}>{item.title}</Text>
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

const Items = ({ items, order }: { items: BoardItem[]; order: BoardOrder }) => (
  <>{items.map((item) => <Row key={item.id} item={item} jobs={order.jobs.filter((j) => j.order_item_id === item.id)} order={order} />)}</>
)

function Group({ items, order }: { items: BoardItem[]; order: BoardOrder }) {
  const [all, setAll] = useState(false)
  const sorted = [...items].sort((a, b) => (a.group?.no ?? 0) - (b.group?.no ?? 0))
  const pieces = items.reduce((n, i) => n + i.quantity, 0)
  return (
    <section className="flex flex-col gap-y-3 rounded-lg border p-3">
      <Text size="small" weight="plus">{items[0].group && groupTitle(items[0].group)} · {pieces} cái</Text>
      <ul className="flex flex-wrap gap-x-8 gap-y-4"><Items items={all ? sorted : sorted.slice(0, SHOWN)} order={order} /></ul>
      {items.length > SHOWN && (
        <Button size="small" variant="transparent" className="self-start" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Thu gọn" : `Xem thêm ${items.length - SHOWN} món`}
        </Button>
      )}
    </section>
  )
}

/** The order's lines, each with the sides printed on it */
export function OrderPrints({ order, onChanged }: { order: BoardOrder; onChanged: () => void | Promise<void> }) {
  const known = new Set(order.items.map((i) => i.id))
  // Jobs made before lines were recorded, or whose line was edited away
  const loose = order.jobs.filter((j) => !j.order_item_id || !known.has(j.order_item_id))
  const groups = [...new Set(order.items.flatMap((i) => i.group?.id ?? []))]
  const alone = order.items.filter((i) => !i.group)

  return (
    <div className="flex flex-col gap-y-3">
      <WholeOrder order={order} />
      {groups.map((id) => <Group key={id} items={order.items.filter((i) => i.group?.id === id)} order={order} />)}
      {alone.length + loose.length > 0 && (
        <ul className="flex flex-wrap gap-x-8 gap-y-4">
          <Items items={alone} order={order} />
          {loose.length > 0 && <Row jobs={loose} order={order} />}
        </ul>
      )}
      <TrackingLine order={order} onChanged={onChanged} />
    </div>
  )
}
