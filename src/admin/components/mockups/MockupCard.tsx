import { useState } from "react"
import { Badge, Button } from "@medusajs/ui"
import type { GarmentColor } from "@tshirt-platform/shared"
import type { Mockup } from "../../lib/api"
import { MockupEditor } from "./MockupEditor"
import { SamplePicture } from "./SamplePicture"

type Props = {
  mockup: Mockup
  colors: GarmentColor[]
  first: boolean
  last: boolean
  onMove: (delta: -1 | 1) => void
  onRemove: () => void
  onChanged: (m: Mockup) => void
}

export function MockupCard({ mockup, colors, first, last, onMove, onRemove, onChanged }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <li className="flex flex-col gap-y-2 rounded-lg border p-2 text-sm">
      <SamplePicture mockup={mockup} hex={mockup.dark ? "#1A1A1A" : "#F4F4F0"} art="design" width={400} />
      <div className="truncate font-medium" title={mockup.name}>{mockup.name}</div>
      <div className="flex flex-wrap gap-1">
        <Badge size="2xsmall" color="grey">{mockup.dark ? "Vải tối" : "Vải sáng"}</Badge>
        <Badge size="2xsmall" color={mockup.checked ? "green" : "orange"}>
          {mockup.checked ? "Đang dùng" : "Chờ kiểm tra"}
        </Badge>
      </div>
      <div className="flex flex-wrap gap-1">
        <Button size="small" variant={mockup.checked ? "secondary" : "primary"} onClick={() => setOpen(true)}>
          {mockup.checked ? "Chỉnh" : "Kiểm tra"}
        </Button>
        <Button size="small" variant="transparent" disabled={first} aria-label="Đưa lên trước" onClick={() => onMove(-1)}>←</Button>
        <Button size="small" variant="transparent" disabled={last} aria-label="Đưa ra sau" onClick={() => onMove(1)}>→</Button>
        <Button size="small" variant="transparent" onClick={onRemove}>Bỏ</Button>
      </div>
      {open && <MockupEditor mockup={mockup} colors={colors} onChanged={onChanged} onClose={() => setOpen(false)} />}
    </li>
  )
}
