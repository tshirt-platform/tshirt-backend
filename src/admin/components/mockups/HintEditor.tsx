import { useRef, useState } from "react"
import { Button, Label, Switch, Text } from "@medusajs/ui"
import { photoUrl, sampleUrl, saveHints, type Hint, type HintKind, type Mockup } from "../../lib/api"
import { fitWidth } from "./fit"
import type { useMockupTask } from "./useMockupTask"

const KINDS: Record<HintKind, { label: string; color: string }> = {
  shirt: { label: "Đây là áo", color: "#00a878" },
  not_shirt: { label: "Không phải áo", color: "#e5484d" },
  front: { label: "Tay, tóc che trước áo", color: "#3b82f6" },
}
/** Shows the cut-out plainly: no real photo has a shirt this pink */
const CUT_COLOR = "#FF3D9A"
const MIN_STEP = 0.004
const MAX_POINTS = 400

type Props = { mockup: Mockup; task: ReturnType<typeof useMockupTask> }

/** Correct the cut-out by circling what the machine got wrong. Later circles win over earlier ones */
export function HintEditor({ mockup, task }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [kind, setKind] = useState<HintKind>("shirt")
  const [added, setAdded] = useState<Hint[]>([])
  const [drawing, setDrawing] = useState<[number, number][]>([])
  const [painted, setPainted] = useState(true)
  const [zoom, setZoom] = useState(1)

  if (!mockup.can_split) {
    return (
      <Text size="small" className="text-ui-fg-subtle">
        Mockup có sẵn này đã được cắt bằng tay và không kèm ảnh gốc, nên không cắt lại được. Bạn vẫn chỉnh được lưới in ở bước 2.
      </Text>
    )
  }

  const at = (e: React.PointerEvent): [number, number] => {
    const r = box.current!.getBoundingClientRect()
    const share = (v: number) => Math.min(1, Math.max(0, Math.round(v * 10000) / 10000))
    return [share((e.clientX - r.left) / r.width), share((e.clientY - r.top) / r.height)]
  }

  function extend(e: React.PointerEvent) {
    if (drawing.length === 0 || drawing.length >= MAX_POINTS) return
    const next = at(e)
    const last = drawing[drawing.length - 1]
    if (Math.hypot(next[0] - last[0], next[1] - last[1]) * zoom > MIN_STEP) setDrawing([...drawing, next])
  }

  function finish() {
    if (drawing.length >= 3) setAdded([...added, { kind, points: drawing }])
    setDrawing([])
  }

  const apply = (hints: Hint[]) => task.run(() => saveHints(mockup.id, hints)).then((m) => m && setAdded([]))
  const shapes: Hint[] = drawing.length > 0 ? [...added, { kind, points: drawing }] : added

  return (
    <div className="flex flex-col gap-y-4">
      <Text size="small" className="text-ui-fg-subtle">
        Vùng máy nhận là áo đang tô hồng. Chỗ nào sai thì giữ chuột khoanh quanh chỗ đó, khoanh hơi dư cũng được: máy tự bám theo mép áo.
      </Text>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Vùng khoanh là gì">
        {(Object.keys(KINDS) as HintKind[]).map((k) => (
          <Button key={k} size="small" variant={k === kind ? "primary" : "secondary"} aria-pressed={k === kind} onClick={() => setKind(k)}>
            <span className="size-2.5 rounded-full" style={{ backgroundColor: KINDS[k].color }} />
            {KINDS[k].label}
          </Button>
        ))}
        <div className="ml-auto flex items-center gap-x-4">
          <div className="flex items-center gap-x-2">
            <Switch id="painted" checked={painted} onCheckedChange={setPainted} />
            <Label htmlFor="painted" size="small">Tô hồng</Label>
          </div>
          <label className="flex items-center gap-x-2 text-sm">
            Phóng to
            <input type="range" min={1} max={4} step={0.5} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
        </div>
      </div>

      <div className="bg-ui-bg-subtle max-h-[62vh] overflow-auto rounded-md border">
        <div
          ref={box}
          className="relative mx-auto cursor-crosshair touch-none select-none"
          style={{ width: `calc(${zoom} * ${fitWidth(mockup)})`, aspectRatio: `${mockup.width} / ${mockup.height}` }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            setDrawing([at(e)])
          }}
          onPointerMove={extend}
          onPointerUp={finish}
          onPointerCancel={() => setDrawing([])}
        >
          <img
            src={painted ? sampleUrl(mockup, CUT_COLOR, "none", 1400) : photoUrl(mockup)}
            alt={mockup.name}
            draggable={false}
            className="size-full"
          />
          <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 1 1" preserveAspectRatio="none">
            {shapes.map((shape, i) => (
              <polygon
                key={i}
                points={shape.points.map((p) => p.join(",")).join(" ")}
                fill={KINDS[shape.kind].color}
                fillOpacity={0.35}
                stroke={KINDS[shape.kind].color}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="small" disabled={added.length === 0} isLoading={task.busy} onClick={() => void apply([...mockup.hints, ...added])}>
          Cắt lại với {added.length} vùng vừa khoanh
        </Button>
        <Button size="small" variant="secondary" disabled={added.length === 0 || task.busy} onClick={() => setAdded(added.slice(0, -1))}>
          Bỏ vùng vừa khoanh
        </Button>
        {mockup.hints.length > 0 && (
          <>
            <Button size="small" variant="secondary" disabled={task.busy} onClick={() => void apply(mockup.hints.slice(0, -1))}>
              Hoàn tác lần sửa trước
            </Button>
            <Button size="small" variant="transparent" disabled={task.busy} onClick={() => void apply([])}>
              Xoá hết {mockup.hints.length} vùng đã sửa
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
