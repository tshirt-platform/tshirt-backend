import { Button, InlineTip } from "@medusajs/ui"
import type { GarmentColor } from "@tshirt-platform/shared"
import { rowFor } from "../../lib/fabric-colors"

/** Colours that are sold but have no row, so the store leaves them out */
export function MissingColors({ names, onAdd }: { names: string[]; onAdd: (rows: GarmentColor[]) => void }) {
  if (names.length === 0) return null
  return (
    <InlineTip variant="warning" label="Khách chưa thấy">
      <span>Biến thể có màu {names.join(", ")} nhưng bảng dưới chưa có, nên cửa hàng không hiện.</span>
      <Button size="small" variant="secondary" className="mt-2 block" onClick={() => onAdd(names.map(rowFor))}>
        Thêm {names.length} màu
      </Button>
    </InlineTip>
  )
}
