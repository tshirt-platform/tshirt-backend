import { useState } from "react"
import { Button, toast, usePrompt } from "@medusajs/ui"
import type { PrintJobStatus } from "@tshirt-platform/shared"
import { canCancel, moveOrder, NEXT_STEP, type BoardOrder } from "../../lib/print-board"
import { ShipPrompt } from "./ShipPrompt"

type Props = {
  order: BoardOrder
  /** Called after a change, and after a refusal, since the screen is then out of date */
  onChanged: () => void | Promise<void>
}

const AFTER_CANCEL = " Khách sẽ thấy đơn đã huỷ và không chuyển khoản được nữa. Tiền đã nhận nằm ở mục “Cần trả lại tiền”."

export function OrderActions({ order, onChanged }: Props) {
  const confirm = usePrompt()
  const [busy, setBusy] = useState<PrintJobStatus | null>(null)
  const [shipping, setShipping] = useState(false)
  // While the money is on its way the order has another button, next to its amounts
  const next = order.order_canceled || order.status === "waiting_payment" ? undefined : NEXT_STEP[order.status]
  const cancellable = canCancel(order.jobs)

  async function move(to: PrintJobStatus, done: string, tracking?: string) {
    setBusy(to)
    let moved = false
    try {
      await moveOrder(order.id, to, tracking)
      moved = true
      toast.success(`Đơn #${order.display_id}: ${done}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không đổi được trạng thái")
    } finally {
      // Kept busy until the new state is on screen, so the old button cannot be pressed again
      await onChanged()
      setBusy(null)
      if (moved) setShipping(false)
    }
  }

  async function cancel() {
    const agreed = await confirm({
      title: `Huỷ in đơn #${order.display_id}?`,
      description: `Mọi bản in của đơn sẽ bị huỷ và không khôi phục được.${order.payment ? AFTER_CANCEL : ""}${order.order_canceled ? "" : " Đơn hàng trong Medusa vẫn giữ nguyên, cần huỷ riêng."}`,
      confirmText: "Huỷ in",
      cancelText: "Không huỷ",
    })
    if (agreed) await move("cancelled", "đã huỷ in")
  }

  if (!next && !cancellable) return null
  return (
    <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
      {cancellable && (
        <Button size="small" variant="transparent" disabled={busy !== null} isLoading={busy === "cancelled"} onClick={cancel}>
          Huỷ in
        </Button>
      )}
      {next && (
        <Button
          size="small"
          disabled={busy !== null}
          isLoading={busy === next.to}
          onClick={() => (next.to === "shipped" ? setShipping(true) : move(next.to, next.done))}
        >
          {next.label}
        </Button>
      )}
      {shipping && next?.to === "shipped" && (
        <ShipPrompt
          title={`Giao đơn #${order.display_id} cho vận chuyển`}
          submitLabel={next.label}
          onClose={() => setShipping(false)}
          onShip={(tracking) => move("shipped", next.done, tracking)}
        />
      )}
    </div>
  )
}
