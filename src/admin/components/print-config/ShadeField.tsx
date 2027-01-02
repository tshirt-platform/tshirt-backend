import { useRef } from "react"
import { Input } from "@medusajs/ui"
import type { GarmentColor } from "@tshirt-platform/shared"
import { isHex, shaded } from "../../lib/fabric-colors"

/** The shade of a cloth, by palette or by code. Both report every step on the way, so the row remembers where it began */
export function ShadeField({ color, onChange }: { color: GarmentColor; onChange: (color: GarmentColor) => void }) {
  const start = useRef<GarmentColor | null>(null)
  const set = (hex: string) => {
    start.current ??= color
    onChange(shaded(start.current, color, hex))
  }
  const done = () => {
    start.current = null
  }
  return (
    <div className="flex items-center gap-x-2">
      <input
        type="color"
        aria-label={`Màu ${color.name}`}
        value={isHex(color.hex) ? color.hex : "#000000"}
        onChange={(e) => set(e.target.value.toUpperCase())}
        onBlur={done}
        className="size-8 cursor-pointer rounded border"
      />
      <Input
        size="small" className="w-24" aria-label={`Mã màu ${color.name}`} placeholder="#RRGGBB"
        aria-invalid={!isHex(color.hex)} value={color.hex} onChange={(e) => set(e.target.value)} onBlur={done}
      />
    </div>
  )
}
