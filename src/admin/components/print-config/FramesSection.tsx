import { useState } from "react"
import { Button, InlineTip, Text } from "@medusajs/ui"
import { isFlatPanel } from "@tshirt-platform/shared"
import { hasMeasurements } from "../../lib/print-form"
import { SIDES } from "../../lib/print-frames"
import { formatNumber } from "../../lib/print-text"
import { garmentWords } from "../../lib/shirt-type"
import { CopyConfig } from "./CopyConfig"
import { FrameSide } from "./FrameSide"
import { NoticeLine } from "./NoticeLine"
import type { PrintForm } from "./usePrintForm"

type Props = { form: PrintForm; productId: string }

/** Where the product is printed: one frame per side, the same on every size */
export function FramesSection({ form, productId }: Props) {
  const [large, setLarge] = useState(false)
  const { config } = form
  const rows = [...config.size_chart].sort((a, b) => a.chest - b.chest || a.length - b.length)
  const [smallest, largest] = [rows[0], rows[rows.length - 1]]
  const shown = large ? largest : smallest
  const words = garmentWords(config.shirt_type)

  if (!hasMeasurements(config)) return <Text size="small" className="text-ui-fg-subtle">Điền đủ số đo ở trên để đặt khung in.</Text>

  return (
    <div className="flex flex-col gap-y-4">
      <Text size="small" className="text-ui-fg-subtle">
        Khung hồng là vùng khách được thiết kế, vẽ đúng tỉ lệ. Kéo khung để dời, kéo góc để đổi cỡ, hoặc gõ số.
        {rows.length > 1 && " Mọi size dùng chung một khung, nên khung phải vừa size nhỏ nhất."}
      </Text>
      {!config.print && (
        <InlineTip label="Khung tự động">
          Sản phẩm này chưa đặt khung riêng nên khung đang tự tính theo số đo. Chỉnh khung hoặc kiểu in rồi bấm Lưu là khung cố định theo ý bạn.
        </InlineTip>
      )}
      {form.framesOutdated && (
        <InlineTip variant="warning" label="Xem lại khung">
          Loại sản phẩm hoặc số đo đã đổi, còn khung in vẫn giữ như cũ. Nếu khung không còn hợp, bấm “Gợi ý theo số đo”.
        </InlineTip>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="small" variant="secondary" onClick={form.suggest}>Gợi ý theo số đo</Button>
        <CopyConfig productId={productId} onCopy={form.copyFrom} />
        {rows.length > 1 && (
          <div className="flex items-center gap-x-2 sm:ml-auto" role="group" aria-label="Xem trên size">
            <span className="text-ui-fg-subtle text-sm">Xem trên</span>
            {[false, true].map((big) => (
              <Button key={String(big)} size="small" variant={large === big ? "primary" : "secondary"} aria-pressed={large === big} onClick={() => setLarge(big)}>
                {big ? `Lớn nhất (${largest.size})` : `Nhỏ nhất (${smallest.size})`}
              </Button>
            ))}
          </div>
        )}
      </div>
      <NoticeLine form={form} place="frames" undoLabel="Hoàn tác" />
      <div className="grid gap-4 lg:grid-cols-2">
        {SIDES.map((side) => <FrameSide key={side} form={form} side={side} large={large && rows.length > 1} />)}
      </div>
      <Text size="xsmall" className="text-ui-fg-subtle">
        {rows.length > 1 ? `Đang vẽ size ${shown.size}` : "Hình vẽ"}: {words.body} rộng {formatNumber(shown.chest / 2)} cm, {isFlatPanel(config.shirt_type) ? "cao" : "dài"} {formatNumber(shown.length)} cm khi trải phẳng.
      </Text>
    </div>
  )
}
