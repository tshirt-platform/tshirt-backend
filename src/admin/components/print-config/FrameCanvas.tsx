import { useRef, useState } from "react"
import { garmentDrawing, type DesignSide, type GarmentMeasurements, type PrintFrame } from "@tshirt-platform/shared"
import { SIDE_LABEL } from "../../lib/api"
import { BY_HAND, BY_KEY, collarDropMm, largestSize, moveFrame, resizeFrame, type Corner } from "../../lib/print-frames"
import { cm } from "../../lib/print-text"

type Props = {
  garment: GarmentMeasurements
  side: DesignSide
  frame: PrintFrame
  /** Draws the largest size instead of the smallest; the frame stays the same */
  large: boolean
  invalid: boolean
  onChange: (frame: PrintFrame) => void
}
type Drag = { x: number; y: number; start: PrintFrame; corner: Corner | null }

const CORNERS: { corner: Corner; name: string; place: string }[] = [
  { corner: { x: -1, y: -1 }, name: "Góc trên bên trái", place: "left-0 top-0 -translate-x-2/3 -translate-y-2/3 cursor-nwse-resize" },
  { corner: { x: 1, y: -1 }, name: "Góc trên bên phải", place: "right-0 top-0 translate-x-2/3 -translate-y-2/3 cursor-nesw-resize" },
  { corner: { x: -1, y: 1 }, name: "Góc dưới bên trái", place: "bottom-0 left-0 -translate-x-2/3 translate-y-2/3 cursor-nesw-resize" },
  { corner: { x: 1, y: 1 }, name: "Góc dưới bên phải", place: "bottom-0 right-0 translate-x-2/3 translate-y-2/3 cursor-nwse-resize" },
]
/** Where the dot sits inside its larger touch target, so that it lands on the corner itself */
const DOT = (c: Corner) => ({ left: `${c.x === 1 ? 33.3 : 66.7}%`, top: `${c.y === 1 ? 33.3 : 66.7}%` })
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const PAD_MM = 20

/** The garment to scale with the print frame on it. HTML over SVG: real buttons, focus and touch handling */
export function FrameCanvas({ garment, side, frame, large, invalid, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  const biggest = largestSize(garment)
  const drawing = garmentDrawing(large ? biggest : garment, side)
  // Both sizes share one scale: switching makes the shirt grow, not the frame shrink
  const all = [garmentDrawing(garment, side).bounds, garmentDrawing(biggest, side).bounds]
  const left = Math.min(...all.map((b) => b.left)) - PAD_MM
  const top = Math.min(...all.map((b) => b.top)) - PAD_MM
  const width = Math.max(...all.map((b) => b.left + b.width)) + PAD_MM - left
  const height = Math.max(...all.map((b) => b.top + b.height)) + PAD_MM - top
  const drop = collarDropMm(garment, side)
  const percent = (v: number, of: number) => `${(100 * v) / of}%`

  function begin(e: React.PointerEvent, corner: Corner | null) {
    if (e.button !== 0 || drag) return
    e.stopPropagation()
    box.current?.setPointerCapture(e.pointerId)
    setDrag({ x: e.clientX, y: e.clientY, start: frame, corner })
  }

  function move(e: React.PointerEvent) {
    if (!drag || !box.current) return
    const mmPerPx = width / box.current.getBoundingClientRect().width
    const [dx, dy] = [(e.clientX - drag.x) * mmPerPx, (e.clientY - drag.y) * mmPerPx]
    if (dx === 0 && dy === 0) return
    onChange(drag.corner
      ? resizeFrame(garment, side, drag.start, drag.corner, dx, dy, BY_HAND)
      : moveFrame(garment, side, drag.start, dx, dy, BY_HAND))
  }

  function key(e: React.KeyboardEvent, corner: Corner | null) {
    const by = ARROWS[e.key]
    if (!by) return
    e.preventDefault()
    e.stopPropagation()
    const [dx, dy] = by.map((v) => v * (e.shiftKey ? 10 : 1))
    onChange(corner ? resizeFrame(garment, side, frame, corner, dx, dy, BY_KEY) : moveFrame(garment, side, frame, dx, dy, BY_KEY))
  }

  const size = `${cm(frame.width_mm)} × ${cm(frame.height_mm)} cm`
  const tone = invalid ? "border-[#e5484d] bg-[#e5484d]/10" : "border-[#e6007e] bg-[#e6007e]/10"

  return (
    <div
      ref={box}
      className="relative mx-auto w-full max-w-md select-none"
      // A frame typed far too large must not cover the fields and the message that says so
      style={{ aspectRatio: `${width} / ${height}`, clipPath: "inset(-1.5rem)" }}
      onPointerMove={move}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => {
        if (drag) onChange(drag.start)
        setDrag(null)
      }}
    >
      <svg className="pointer-events-none absolute inset-0 size-full" viewBox={`${left} ${top} ${width} ${height}`} aria-hidden>
        <g fill="#efeeea" stroke="#8f8e88" strokeWidth={1.2} strokeLinejoin="round">
          {drawing.cloth.map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}
        </g>
        <g fill="none" stroke="#b5b4ad" strokeWidth={1}>
          {drawing.seams.map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}
        </g>
        {drag && frame.offset_x_mm === 0 && (
          <line x1={0} x2={0} y1={0} y2={top + height} stroke="#e6007e" strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <div
        role="group"
        tabIndex={0}
        aria-roledescription="khung kéo được"
        aria-label={`Khung in ${SIDE_LABEL[side].toLowerCase()}, ${size}. Phím mũi tên để dời 1 mm, giữ Shift để dời 1 cm`}
        className={`absolute cursor-move touch-none border-2 outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] ${tone}`}
        style={{
          left: percent(frame.offset_x_mm - frame.width_mm / 2 - left, width),
          top: percent(drop + frame.top_mm - top, height),
          width: percent(frame.width_mm, width),
          height: percent(frame.height_mm, height),
        }}
        onPointerDown={(e) => begin(e, null)}
        onKeyDown={(e) => key(e, null)}
      >
        <span className="pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap rounded bg-white/90 px-1 text-xs tabular-nums text-[#3b3a36]">
          {size}
        </span>
        {CORNERS.map(({ corner, name, place }) => (
          <button
            key={name}
            type="button"
            aria-label={`${name}, phím mũi tên để đổi cỡ khung`}
            className={`group absolute size-6 touch-none outline-none [@media(pointer:coarse)]:size-10 ${place}`}
            onPointerDown={(e) => begin(e, corner)}
            onKeyDown={(e) => key(e, corner)}
          >
            <span
              className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#e6007e] bg-white group-focus-visible:ring-2 group-focus-visible:ring-[#3b82f6]"
              style={DOT(corner)}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
