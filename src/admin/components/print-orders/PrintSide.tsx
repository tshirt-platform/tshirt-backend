import { useState } from "react"
import { Button, Select, Text, toast, usePrompt } from "@medusajs/ui"
import { PRINT_METHOD_IDS, type PrintMethod } from "@tshirt-platform/shared"
import type { BoardStatus } from "../../../lib/print-board/board"
import { METHOD_LABEL } from "../../../lib/print-board/labels"
import { downloadPackage, sideLabel, type BoardJob } from "../../lib/print-board"
import { PrintStatus } from "./PrintStatus"

/** Printing one of these is a loss for the shop, so the files are not handed out without asking */
const ASK_FIRST: Partial<Record<BoardStatus, { title: string; description: string }>> = {
  waiting_payment: {
    title: "Đơn này chưa nhận đủ tiền",
    description: "Khách chưa chuyển khoản đủ nên chưa nên in. Phiếu in trong gói sẽ ghi “CHƯA NHẬN TIỀN”. Bạn vẫn muốn tải?",
  },
  cancelled: { title: "Đơn này đã huỷ", description: "Đơn đã huỷ thì không in nữa. Bạn vẫn muốn tải file in?" },
}
const SENT: BoardStatus[] = ["shipped", "delivered"]

/** One printed side: its preview, how it is printed, and its own status when the order's sides are at different steps */
export function PrintSide({ job, orderStatus }: { job: BoardJob; orderStatus: BoardStatus }) {
  const confirm = usePrompt()
  const [loading, setLoading] = useState(false)
  // Only for the download: the order keeps the method it was placed with
  const [method, setMethod] = useState<PrintMethod>(job.method)
  const label = sideLabel(job.side)
  // Waiting for money is said once, on the order
  const usual = orderStatus === "waiting_payment" ? "pending" : orderStatus

  // In a cancelled order only what already left the shop is worth telling apart
  const differs = job.status !== usual && (orderStatus !== "cancelled" || SENT.includes(job.status))

  async function download() {
    const ask = ASK_FIRST[orderStatus]
    if (ask && !(await confirm({ ...ask, confirmText: "Vẫn tải", cancelText: "Không tải" }))) return
    setLoading(true)
    try {
      const { warnings, processed } = await downloadPackage(job.id, method)
      if (!processed) toast.warning("Gói này chỉ có file gốc của khách, chưa tách file in và chưa đo cỡ hình. Phiếu in ghi rõ lý do và cách xử lý.")
      else if (warnings > 0) toast.warning(`Có ${warnings} điều cần xem trước khi in. Hãy đọc khung vàng trong phiếu in (workorder.html).`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không tải được file in")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex w-36 flex-col items-center gap-y-1">
      {job.preview_url ? (
        <a href={job.preview_url} target="_blank" rel="noreferrer" title="Xem ảnh lớn">
          <img
            src={job.preview_url}
            alt={`Bản in ${label.toLowerCase()}`}
            loading="lazy"
            className="bg-ui-bg-subtle size-36 rounded-lg border object-contain"
          />
        </a>
      ) : (
        <div className="bg-ui-bg-subtle text-ui-fg-muted flex size-36 items-center justify-center rounded-lg border text-xs">
          Chưa có ảnh
        </div>
      )}
      <Text size="small" weight="plus">{label}</Text>
      <Select size="small" value={method} onValueChange={(v) => setMethod(v as PrintMethod)} disabled={loading}>
        <Select.Trigger aria-label={`Kiểu in ${label.toLowerCase()}`}>
          <Select.Value />
        </Select.Trigger>
        <Select.Content>
          {PRINT_METHOD_IDS.map((id) => (
            <Select.Item key={id} value={id}>{METHOD_LABEL[id]}</Select.Item>
          ))}
        </Select.Content>
      </Select>
      {method !== job.method && (
        <Text size="xsmall" className="text-ui-fg-subtle text-center">Kiểu đã đặt: {METHOD_LABEL[job.method]}</Text>
      )}
      <Button size="small" variant="secondary" className="w-full" isLoading={loading} onClick={download}>
        Tải file in
      </Button>
      {differs && <PrintStatus status={job.status} />}
    </div>
  )
}
