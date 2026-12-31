import { useRef } from "react"
import { Button, Label, Switch, Text } from "@medusajs/ui"
import { isFlatPanel, mmToPx, toGarmentMeasurements, type DesignSide, type PrintFrame } from "@tshirt-platform/shared"
import { SIDE_LABEL } from "../../lib/api"
import { errorsOf } from "../../lib/print-form"
import { framePresets, obstacle, sameFrame, startingFrame } from "../../lib/print-frames"
import { garmentWords, offsetText } from "../../lib/shirt-type"
import { FrameCanvas } from "./FrameCanvas"
import { NumberField } from "./NumberField"
import type { PrintForm } from "./usePrintForm"

const OBSTACLE_TEXT = {
  pocket: "Khung đang đè lên túi trước. Chỗ này gồ lên nên khó ép phẳng, hãy hỏi xưởng trước.",
  placket: "Khung đang đè lên hàng nút. Hình in ngang qua nút sẽ bị đứt, nên đặt lệch sang một bên ngực.",
}

type Props = { form: PrintForm; side: DesignSide; large: boolean }

/** One side of the product: whether it is printed, and where */
export function FrameSide({ form, side, large }: Props) {
  const { config, setup, setFrames } = form
  const garment = toGarmentMeasurements(config)
  const frame = setup.frames[side]
  const lastFrame = useRef<PrintFrame | null>(null)
  const set = (next: PrintFrame) => setFrames({ ...setup.frames, [side]: next })
  const patch = (change: Partial<PrintFrame>) => { if (frame) set({ ...frame, ...change }) }

  function toggle(on: boolean) {
    if (on) return set(lastFrame.current ?? startingFrame(garment, side))
    lastFrame.current = frame ?? null
    const { [side]: _off, ...rest } = setup.frames
    setFrames(rest)
  }

  const words = garmentWords(config.shirt_type)
  const errors = errorsOf(config, side)
  const over = frame ? obstacle(garment, side, frame) : null
  const mm = (v: number) => Math.round(v * 10)

  return (
    <div className="flex min-w-0 flex-col gap-y-4 rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <span className="txt-compact-medium-plus">{SIDE_LABEL[side]}</span>
        <div className="flex items-center gap-x-2">
          <Label size="small" htmlFor={`print-${side}`}>In mặt này</Label>
          <Switch id={`print-${side}`} size="small" checked={frame !== undefined} onCheckedChange={toggle} />
        </div>
      </div>

      {!frame ? (
        <Text size="small" className="text-ui-fg-subtle">Mặt này không in, khách sẽ không thấy nút chọn mặt này khi thiết kế.</Text>
      ) : (
        <>
          <FrameCanvas garment={garment} side={side} frame={frame} large={large} invalid={Object.keys(errors).length > 0} onChange={set} />
          <div className="flex flex-wrap gap-2" role="group" aria-label={`Vị trí hay dùng, ${SIDE_LABEL[side].toLowerCase()}`}>
            {framePresets(garment, side).map((p) => (
              <Button key={p.label} size="small" variant="secondary" className="aria-pressed:border-ui-border-interactive aria-pressed:border" aria-pressed={sameFrame(p.frame, frame)} onClick={() => set(p.frame)}>
                {p.label}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <NumberField label="Rộng" unit="cm" step={0.5} value={frame.width_mm / 10} error={errors.width} onChange={(v) => patch({ width_mm: mm(v) })} />
            <NumberField label="Cao" unit="cm" step={0.5} value={frame.height_mm / 10} error={errors.height} onChange={(v) => patch({ height_mm: mm(v) })} />
            <NumberField label={`Cách ${words.edge}`} unit="cm" step={0.5} value={frame.top_mm / 10} error={errors.top} onChange={(v) => patch({ top_mm: mm(v) })} />
            <NumberField
              label="Lệch khỏi giữa" unit="cm" step={0.5} value={frame.offset_x_mm / 10} error={errors.offset}
              hint={offsetText(frame.offset_x_mm, side, !isFlatPanel(config.shirt_type))}
              onChange={(v) => patch({ offset_x_mm: mm(v) })}
            />
          </div>
          {errors.side && <p role="alert" className="text-ui-fg-error text-sm">{errors.side}</p>}
          {over && <p className="text-ui-tag-orange-text text-sm">{OBSTACLE_TEXT[over]}</p>}
          <Text size="xsmall" className="text-ui-fg-subtle">
            File in: {mmToPx(frame.width_mm, setup.dpi)} × {mmToPx(frame.height_mm, setup.dpi)} px ở {setup.dpi} DPI
          </Text>
        </>
      )}
    </div>
  )
}
