import { useState } from "react"
import { changeMockup, type Mockup, type MockupChange } from "../../lib/api"
import type { useMockupTask } from "./useMockupTask"

type Props = { mockup: Mockup; task: ReturnType<typeof useMockupTask> }
type SliderProps = { label: string; value: number; min: number; max: number; disabled: boolean; onDone: (v: number) => void }

function Slider({ label, value, min, max, disabled, onDone }: SliderProps) {
  const [now, setNow] = useState(value)
  const commit = () => now !== value && onDone(now)
  return (
    <label className="flex items-center gap-x-3 text-sm">
      <span className="text-ui-fg-subtle w-40 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={now}
        disabled={disabled}
        className="min-w-0 flex-1"
        onChange={(e) => setNow(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <span className="w-10 text-right tabular-nums">{Math.round(now * 100)}%</span>
    </label>
  )
}

/** The little that cannot be read from the photo: how the print darkens where the body turns away */
export function LightControls({ mockup, task }: Props) {
  const change = (c: MockupChange) => void task.run(() => changeMockup(mockup.id, c))
  const [left, right] = mockup.away
  return (
    <div className="flex flex-col gap-y-2">
      <Slider key={`l${left}`} label="Tối dần về bên trái" value={left} min={0} max={0.5} disabled={task.busy} onDone={(v) => change({ away: [v, right] })} />
      <Slider key={`r${right}`} label="Tối dần về bên phải" value={right} min={0} max={0.5} disabled={task.busy} onDone={(v) => change({ away: [left, v] })} />
      {mockup.dark && (
        <Slider key={`b${mockup.lit}`} label="Độ sáng hình in" value={mockup.lit} min={0.3} max={1.3} disabled={task.busy} onDone={(lit) => change({ lit })} />
      )}
    </div>
  )
}
