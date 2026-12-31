import { useState } from "react"
import { Button, Text, toast } from "@medusajs/ui"
import type { PrintJobStatus } from "@tshirt-platform/shared"
import { downloadPackage, sideLabel, type BoardJob } from "../../lib/print-board"
import { PrintStatus } from "./PrintStatus"

/** One printed side: its preview, and its own status when the order's sides are at different steps */
export function PrintSide({ job, orderStatus }: { job: BoardJob; orderStatus: PrintJobStatus }) {
  const [loading, setLoading] = useState(false)
  const label = sideLabel(job.side)

  async function download() {
    setLoading(true)
    try {
      const warnings = await downloadPackage(job.id)
      if (warnings > 0) toast.warning("File in thiếu vài thông tin. Hãy đọc mục “Cần xác nhận trước khi in” trong phiếu sản xuất.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không tải được file in")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex w-28 flex-col items-center gap-y-1">
      {job.preview_url ? (
        <a href={job.preview_url} target="_blank" rel="noreferrer" title="Xem ảnh lớn">
          <img
            src={job.preview_url}
            alt={`Bản in ${label.toLowerCase()}`}
            loading="lazy"
            className="bg-ui-bg-subtle size-28 rounded-lg border object-contain"
          />
        </a>
      ) : (
        <div className="bg-ui-bg-subtle text-ui-fg-muted flex size-28 items-center justify-center rounded-lg border text-xs">
          Chưa có ảnh
        </div>
      )}
      <Text size="small" weight="plus">{label}</Text>
      <Button size="small" variant="secondary" className="w-full" isLoading={loading} onClick={download}>
        Tải file in
      </Button>
      {job.status !== orderStatus && <PrintStatus status={job.status} />}
    </div>
  )
}
