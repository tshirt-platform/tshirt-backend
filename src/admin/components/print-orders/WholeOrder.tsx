import { useRef, useState } from "react"
import { Button, Text, toast, usePrompt } from "@medusajs/ui"
import { downloadOrder, jobsToFetch, type Finished } from "../../lib/order-package"
import type { BoardOrder } from "../../lib/print-board"
import { ASK_FIRST } from "./ask-first"

/** Everything of an order in one zip, with a sheet to count by and a tag for every bag */
export function WholeOrder({ order }: { order: BoardOrder }) {
  const confirm = usePrompt()
  const finished = useRef<{ key: string; units: Finished }>({ key: "", units: new Map() })
  const [progress, setProgress] = useState<{ done: number; all: number } | null>(null)
  const jobs = jobsToFetch(order)
  if (order.jobs.length < 2 || jobs.length === 0) return null

  async function download() {
    const ask = ASK_FIRST[order.status]
    if (ask && !(await confirm({ ...ask, confirmText: "Vẫn tải", cancelText: "Không tải" }))) return
    // What was made for the order as it was before an edit or a payment says the wrong things now
    const key = JSON.stringify([order.status, order.items, order.jobs])
    if (finished.current.key !== key) finished.current = { key, units: new Map() }
    setProgress({ done: 0, all: jobs.length })
    try {
      const { warnings, unprocessed } = await downloadOrder(order, finished.current.units, (done, all) => setProgress({ done, all }))
      finished.current = { key: "", units: new Map() }
      if (unprocessed > 0) toast.warning(`${unprocessed} hình chỉ có file gốc của khách, chưa tách file in. Phiếu in của từng hình ghi rõ lý do.`)
      else if (warnings > 0) toast.warning(`${warnings} hình có điều cần xem trước khi in. Tìm dấu ⚠ trong BANG-TONG.html.`)
      else toast.success(`Đã tải đủ file in của đơn #${order.display_id}`)
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Không tải được file in."
      toast.error(`${reason} Bấm tải lại để làm tiếp từ chỗ dừng.`)
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button size="small" variant="secondary" isLoading={progress !== null} onClick={download}>Tải cả đơn ({jobs.length} hình)</Button>
      <Text size="small" className="text-ui-fg-subtle" aria-live="polite">
        {progress ? `Đang làm ${progress.done}/${progress.all}. Giữ trang này mở.` : "Gồm file in, phiếu in, bảng tổng và tem dán túi"}
      </Text>
    </div>
  )
}
