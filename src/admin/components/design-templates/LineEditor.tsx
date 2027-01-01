import { useRef, useState } from "react"
import { Adjustments, Trash } from "@medusajs/icons"
import { Button, IconButton, Input, Label, Select } from "@medusajs/ui"
import { LINE_RANGES, MAX_LINE_LENGTH, TEMPLATE_FONTS } from "../../../lib/design-templates/lines"
import { sized, withWords, type DraftLine, type Sizing } from "../../lib/template-lines"
import type { TemplateLine } from "../../lib/templates"
import { ColorField, Slider } from "./fields"

type Props = {
  line: DraftLine
  number: number
  /** How high it is drawn now, when the preview has said so */
  height: number | undefined
  autoFocus: boolean
  /** The shop's names of the fonts, by id */
  fontNames: Record<string, string>
  onChange: (line: DraftLine) => void
  onRemove: (() => void) | null
}

const bend = (v: number) => (v === 0 ? "Thẳng" : v > 0 ? `Vồng lên ${v}` : `Võng xuống ${-v}`)
const sideways = (v: number) => (v === 0 ? "Chính giữa" : `${v > 0 ? "Phải" : "Trái"} ${Math.round(Math.abs(v) / 8)}%`)
const tilt = (v: number) => (v === 0 ? "Thẳng" : `${v > 0 ? "Phải" : "Trái"} ${Math.abs(v)}°`)

/** One line of a lettering template: its words in plain view, the rest behind a button */
export function LineEditor({ line, number, height, autoFocus, fontNames, onChange, onRemove }: Props) {
  const [open, setOpen] = useState(false)
  const sizing = useRef<Sizing | null>(null)
  const set = (change: Partial<TemplateLine>) => onChange({ ...line, ...change })
  const resize = (width: number) => {
    sizing.current = sized(line, width, sizing.current)
    onChange(sizing.current.made)
  }
  const slider = (field: "curve" | "spacing" | "y" | "x" | "angle") => ({
    value: line[field] ?? 0,
    min: LINE_RANGES[field][0],
    max: LINE_RANGES[field][1],
    onChange: (v: number) => set({ [field]: v }),
  })
  return (
    <li className="flex flex-col gap-y-3 rounded-lg border p-3">
      <div className="flex items-center gap-x-2">
        <div className="min-w-0 flex-1">
          <Input
            aria-label={`Chữ của dòng ${number}`}
            value={line.text}
            maxLength={MAX_LINE_LENGTH}
            autoFocus={autoFocus}
            autoComplete="off"
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange(withWords(line, e.target.value, height))}
          />
        </div>
        <Button size="small" variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Adjustments /> {open ? "Thu gọn" : "Kiểu chữ"}
        </Button>
        {onRemove && (
          <IconButton size="small" variant="transparent" aria-label={`Xoá dòng ${number}`} onClick={onRemove}><Trash /></IconButton>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-y-4">
          <div className="flex flex-col gap-y-1.5">
            <Label size="small" htmlFor={`font-${number}`}>Phông chữ</Label>
            <Select size="small" value={line.font} onValueChange={(v) => set({ font: TEMPLATE_FONTS.find((f) => f === v) ?? line.font })}>
              <Select.Trigger id={`font-${number}`}><Select.Value /></Select.Trigger>
              <Select.Content>{TEMPLATE_FONTS.map((f) => <Select.Item key={f} value={f}>{fontNames[f] ?? f}</Select.Item>)}</Select.Content>
            </Select>
          </div>
          <ColorField label="Màu chữ" value={line.color} onChange={(color) => color && set({ color })} />
          <ColorField label="Viền chữ" optional value={line.outline} onChange={(outline) => set({ outline })} />
          <ColorField label="Đổ bóng" optional value={line.block} onChange={(block) => set({ block })} />
          <ColorField label="Dải nền phía sau" optional value={line.band} onChange={(band) => set({ band })} />
          <div className="flex flex-col">
            <Slider label="Cỡ" shown={`${Math.round(line.width / 8)}% khổ in`} value={line.width} min={LINE_RANGES.width[0]} max={LINE_RANGES.width[1]} step={5} onChange={resize} />
            <Slider label="Lên, xuống" shown={`${Math.round(line.y / 8)}% từ trên`} step={2} {...slider("y")} />
            <Slider label="Trái, phải" shown={sideways(line.x ?? 0)} step={8} {...slider("x")} />
            <Slider label="Nghiêng" shown={tilt(line.angle ?? 0)} step={1} {...slider("angle")} />
            <Slider label="Uốn cong" shown={bend(line.curve ?? 0)} step={2} {...slider("curve")} />
            <Slider label="Giãn chữ" shown={`${Math.round((line.spacing ?? 0) / 10)}%`} step={10} {...slider("spacing")} />
          </div>
          <label className="flex items-center gap-x-2 text-sm">
            <input type="checkbox" className="size-4" checked={line.worn ?? false} onChange={(e) => set({ worn: e.target.checked || undefined })} />
            Vết xước kiểu áo cũ (được in thật lên vải)
          </label>
        </div>
      )}
    </li>
  )
}
