import { useCallback, useEffect, useState } from "react"
import { Text } from "@medusajs/ui"
import { isFlatPanel, type DesignSide } from "@tshirt-platform/shared"
import { listMockups, type Mockup } from "../../lib/api"
import { SIDES } from "../../lib/print-frames"
import { SHIRT_TYPE_LABEL } from "../../lib/shirt-type"
import { MockupSide } from "../mockups/MockupSide"
import type { PrintForm } from "./usePrintForm"

/** Photos of people wearing the product. The splitter only knows shirts, so bags and panels go without */
export function MockupsSection({ form }: { form: PrintForm }) {
  const { config, edit, setup } = form
  const [mockups, setMockups] = useState<Mockup[]>([])
  const [error, setError] = useState<string | null>(null)
  const flat = isFlatPanel(config.shirt_type)

  useEffect(() => {
    if (flat) return
    listMockups().then(setMockups).catch(() => setError("Không kết nối được máy chủ dựng ảnh (tshirt-render)"))
  }, [flat])

  const upsert = useCallback(
    (m: Mockup) =>
      setMockups((list) => (list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [m, ...list])),
    []
  )
  const setIds = (side: DesignSide, change: (ids: string[]) => string[]) =>
    edit((c) => ({ ...c, mockups: { ...c.mockups, [side]: change(c.mockups?.[side] ?? []) } }))

  if (flat) {
    const attached = Object.values(config.mockups ?? {}).some((ids) => ids.length > 0)
    return (
      <Text size="small" className="text-ui-fg-subtle">
        Loại sản phẩm này không dùng ảnh người mặc: khách xem thiết kế trên hình vẽ.
        {attached && " Ảnh áo đang gắn sẽ được gỡ khi bạn bấm Lưu."}
      </Text>
    )
  }
  if (error) return <p className="text-ui-fg-error text-sm">{error}</p>

  const kind = SHIRT_TYPE_LABEL[config.shirt_type ?? "tshirt"].toLowerCase()
  return (
    <div className="flex flex-col gap-y-4">
      <p className="text-ui-fg-subtle text-sm">
        Tải ảnh người mặc {kind} trơn, máy tự tách áo và đặt khổ in. Bạn xem lại rồi bấm “Ảnh này dùng được”: từ lúc đó khách mới thấy ảnh.
        {kind !== "áo thun" && ` Ảnh có sẵn đều chụp áo thun, đừng dùng cho ${kind}.`}
      </p>
      <div className="grid gap-8">
        {SIDES.filter((side) => setup.frames[side]).map((side) => (
          <MockupSide
            key={side}
            side={side}
            ids={config.mockups?.[side] ?? []}
            mockups={mockups}
            colors={config.colors}
            onIds={(change) => setIds(side, change)}
            onChanged={upsert}
          />
        ))}
      </div>
    </div>
  )
}
