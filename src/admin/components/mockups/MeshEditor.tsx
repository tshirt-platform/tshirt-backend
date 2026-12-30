import { useRef, useState } from "react"
import { Button, Text } from "@medusajs/ui"
import { changeMockup, sampleUrl, type Mockup } from "../../lib/api"
import { gridLines, moveAll, movePoint, rounded, transform, type Mesh, type Point } from "../../lib/mesh"
import { fitWidth } from "./fit"
import type { useMockupTask } from "./useMockupTask"

type Props = { mockup: Mockup; hex: string; task: ReturnType<typeof useMockupTask> }
type Drag = { from: Point; start: Mesh; point: [number, number] | null }

const INK = "#e6007e"
const ROW_NAMES = ["Mép trên", "Ngực", "Bụng", "Mép dưới"]
const COL_NAMES = ["trái", "giữa", "phải"]
const NUDGE: Record<string, Point> = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }

/** Twelve points that bend the print round the body. Every drop is saved, so the sample follows */
export function MeshEditor({ mockup, hex, task }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const [mesh, setMesh] = useState<Mesh>(mockup.mesh)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [past, setPast] = useState<Mesh[]>([])
  const height = (1000 * mockup.height) / mockup.width

  const at = (e: React.PointerEvent): Point => {
    const r = svg.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * 1000, ((e.clientY - r.top) / r.height) * height]
  }

  async function save(next: Mesh, before: Mesh, remember = true) {
    const clean = rounded(next)
    setMesh(clean)
    const saved = await task.run(() => changeMockup(mockup.id, { mesh: clean, checked: false }))
    if (!saved) setMesh(before)
    else if (remember) setPast((p) => [...p, before].slice(-50))
  }

  function begin(e: React.PointerEvent, point: Drag["point"]) {
    if (task.busy) return
    e.stopPropagation()
    svg.current!.setPointerCapture(e.pointerId)
    setDrag({ from: at(e), start: mesh, point })
  }

  function move(e: React.PointerEvent) {
    if (!drag) return
    const [x, y] = at(e)
    const [dx, dy] = [x - drag.from[0], y - drag.from[1]]
    if (!drag.point) return setMesh(moveAll(drag.start, dx, dy))
    const [r, c] = drag.point
    const p = drag.start[r][c]
    setMesh(movePoint(drag.start, r, c, [p[0] + dx, p[1] + dy]))
  }

  function end() {
    if (!drag) return
    setDrag(null)
    if (mesh !== drag.start) void save(mesh, drag.start)
  }

  const lines = gridLines(mesh)
  const [left, right, top, bottom] = lines.outline
  const area = [top, right, bottom.split(" ").reverse().join(" "), left.split(" ").reverse().join(" ")].join(" ")
  const step = (label: string, next: () => Mesh) => (
    <Button size="small" variant="secondary" disabled={task.busy} onClick={() => void save(next(), mesh)}>{label}</Button>
  )

  return (
    <div className="flex flex-col gap-y-3">
      <Text size="small" className="text-ui-fg-subtle">
        Khung hồng là khổ in 35 × 50 cm. Đặt cột giữa vào đường giữa thân áo. Người đứng chéo thì nửa phía xa hẹp hơn nửa phía gần.
      </Text>
      <div className="relative mx-auto touch-none select-none overflow-hidden rounded-md" style={{ width: fitWidth(mockup) }}>
        <img src={sampleUrl(mockup, mockup.dark ? "#1A1A1A" : hex, "none", 1100)} alt={mockup.name} draggable={false} className="block w-full" />
        <svg
          ref={svg}
          className="absolute inset-0 size-full"
          viewBox={`0 0 1000 ${height}`}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={() => {
            if (drag) setMesh(drag.start)
            setDrag(null)
          }}
        >
          <polygon points={area} fill={INK} fillOpacity={0.08} className="cursor-move" onPointerDown={(e) => begin(e, null)} />
          <g fill="none" stroke={INK} className="pointer-events-none">
            {lines.inside.map((p, i) => <polyline key={i} points={p} strokeWidth={1.2} opacity={0.7} />)}
            {lines.outline.map((p, i) => <polyline key={i} points={p} strokeWidth={3} />)}
          </g>
          {mesh.map((row, r) =>
            row.map(([x, y], c) => (
              <circle
                key={`${r}-${c}`}
                cx={x}
                cy={y}
                r={11}
                fill="#fff"
                stroke={INK}
                strokeWidth={4}
                tabIndex={0}
                role="button"
                aria-label={`${ROW_NAMES[r]}, ${COL_NAMES[c]}`}
                className="cursor-grab focus:outline-none focus-visible:[stroke:#0a2a22]"
                onPointerDown={(e) => begin(e, [r, c])}
                onKeyDown={(e) => {
                  const by = NUDGE[e.key]
                  if (!by || task.busy) return
                  e.preventDefault()
                  void save(movePoint(mesh, r, c, [x + by[0], y + by[1]]), mesh)
                }}
              />
            ))
          )}
        </svg>
      </div>
      <div className="flex flex-wrap gap-2">
        {step("Nhỏ hơn", () => transform(mesh, 0.98))}
        {step("Lớn hơn", () => transform(mesh, 1.02))}
        {step("Nghiêng trái", () => transform(mesh, 1, -1))}
        {step("Nghiêng phải", () => transform(mesh, 1, 1))}
        <Button
          size="small"
          variant="secondary"
          disabled={past.length === 0 || task.busy}
          onClick={() => {
            const last = past[past.length - 1]
            setPast(past.slice(0, -1))
            void save(last, mesh, false)
          }}
        >
          Hoàn tác
        </Button>
      </div>
    </div>
  )
}
