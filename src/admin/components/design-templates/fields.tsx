import { useId } from "react"
import { Label } from "@medusajs/ui"

type SliderProps = { label: string; shown: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }

export function Slider({ label, shown, value, min, max, step, onChange }: SliderProps) {
  return (
    <label className="flex items-center gap-x-3 text-sm">
      <span className="text-ui-fg-subtle w-24 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={shown} className="h-8 min-w-0 flex-1" onChange={(e) => onChange(Number(e.target.value))} />
      <span className="w-28 shrink-0 text-right tabular-nums">{shown}</span>
    </label>
  )
}

const SWATCHES: [string, string][] = [
  ["#FFFFFF", "Trắng"], ["#141414", "Đen"], ["#F6EAD2", "Kem"], ["#FFC917", "Vàng"], ["#E4372B", "Đỏ"], ["#FF5FA8", "Hồng"], ["#1D4F91", "Xanh dương"], ["#2E7D4F", "Xanh lá"],
]
const AUTO: [string, string, string][] = [
  ["ink", "Rõ trên vải", "Trắng trên vải tối, đen trên vải sáng"],
  ["paper", "Gần màu vải", "Đen trên vải tối, trắng trên vải sáng"],
]
const CHOSEN = "outline outline-2 outline-offset-2 outline-ui-fg-interactive"

type ColorProps = {
  label: string
  value: string | undefined
  /** Words always have a colour; an outline, a shadow and a band can be left out */
  optional?: boolean
  onChange: (color: string | undefined) => void
}

/** A colour that follows the cloth, one of the usual ones, or any other */
export function ColorField({ label, value, optional, onChange }: ColorProps) {
  const id = useId()
  const own = value?.startsWith("#") && !SWATCHES.some(([hex]) => hex === value.toUpperCase())
  return (
    <div className="flex flex-col gap-y-1.5" role="group" aria-labelledby={id}>
      <Label size="small" id={id}>{label}</Label>
      <div className="flex flex-wrap items-center gap-2">
        {optional && (
          <button type="button" aria-pressed={!value} onClick={() => onChange(undefined)} className={`h-8 rounded-md border px-2 text-xs ${value ? "" : CHOSEN}`}>Không</button>
        )}
        {AUTO.map(([name, text, title]) => (
          <button key={name} type="button" title={title} aria-pressed={value === name} onClick={() => onChange(name)} className={`h-8 rounded-md border px-2 text-xs ${value === name ? CHOSEN : ""}`}>{text}</button>
        ))}
        {SWATCHES.map(([hex, name]) => (
          <button key={hex} type="button" title={name} aria-label={name} aria-pressed={value?.toUpperCase() === hex} onClick={() => onChange(hex)} className={`size-8 rounded-full border ${value?.toUpperCase() === hex ? CHOSEN : ""}`} style={{ backgroundColor: hex }} />
        ))}
        <label className={`flex h-8 cursor-pointer items-center gap-x-1.5 rounded-md border px-2 text-xs ${own ? CHOSEN : ""}`}>
          <input type="color" className="size-5 cursor-pointer" value={value?.startsWith("#") ? value : "#888888"} onChange={(e) => onChange(e.target.value.toUpperCase())} />
          Màu khác
        </label>
      </div>
    </div>
  )
}
