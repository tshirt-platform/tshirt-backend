import { useState } from "react"
import { Button, Text, toast } from "@medusajs/ui"
import { saveTracking, type BoardOrder } from "../../lib/print-board"
import { ShipPrompt } from "./ShipPrompt"

/** The order's tracking number, which can be corrected while it is on its way */
export function TrackingLine({ order, onChanged }: { order: BoardOrder; onChanged: () => void | Promise<void> }) {
  const [editing, setEditing] = useState(false)
  const numbers = [...new Set(order.jobs.map((j) => j.tracking_number).filter(Boolean))]
  const shipped = order.jobs.filter((j) => j.status === "shipped")
  if (numbers.length === 0 && shipped.length === 0) return null

  async function save(tracking: string | undefined) {
    try {
      await saveTracking(order.id, tracking ?? "")
      toast.success(`Đơn #${order.display_id}: ${tracking ? "đã sửa mã vận đơn" : "đã bỏ mã vận đơn"}`)
      setEditing(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không sửa được mã vận đơn")
    } finally {
      await onChanged()
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <Text size="small">
        <span className="text-ui-fg-subtle">Mã vận đơn: </span>
        <span className="break-all font-medium">{numbers.join(", ") || "không có"}</span>
      </Text>
      {shipped.length > 0 && (
        <Button size="small" variant="transparent" onClick={() => setEditing(true)}>Sửa mã</Button>
      )}
      {editing && shipped.length > 0 && (
        <ShipPrompt
          title={`Sửa mã vận đơn của đơn #${order.display_id}`}
          submitLabel="Lưu mã"
          current={shipped.find((j) => j.tracking_number)?.tracking_number ?? null}
          onClose={() => setEditing(false)}
          onShip={save}
        />
      )}
    </div>
  )
}
