import { useState } from "react"
import { MOCKUP_AREA, isDarkCloth, type DesignSide, type GarmentColor } from "@tshirt-platform/shared"
import { SIDE_LABEL, uploadMockup, type Mockup } from "../../lib/api"
import { MockupCard } from "./MockupCard"

type Props = {
  side: DesignSide
  ids: string[]
  mockups: Mockup[]
  colors: GarmentColor[]
  /** Takes a change, not a list: an upload ends long after it began, and the list may have moved on */
  onIds: (change: (ids: string[]) => string[]) => void
  onChanged: (m: Mockup) => void
}

/** Says which fabric colours have no suitable photo yet, if any */
function missing(chosen: Mockup[], colors: GarmentColor[]): string | null {
  const ready = chosen.filter((m) => m.checked)
  if (ready.length === 0) return "Chưa có ảnh nào đang dùng: khách sẽ thấy áo vẽ phẳng."
  const lacks = (dark: boolean) => colors.some((c) => isDarkCloth(c.hex) === dark) && !ready.some((m) => m.dark === dark)
  if (lacks(true)) return "Chưa có ảnh áo đen: vải đen đang phải nhuộm từ ảnh áo trắng, nhìn kém thật."
  if (lacks(false)) return "Chưa có ảnh áo trắng: vải sáng đang phải nhuộm từ ảnh áo đen, nhìn kém thật."
  return null
}

/** The photos of one side, in the order the storefront shows them */
export function MockupSide({ side, ids, mockups, colors, onIds, onChanged }: Props) {
  const [uploading, setUploading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const chosen = ids.map((id) => mockups.find((m) => m.id === id)).filter((m): m is Mockup => Boolean(m))
  const unused = mockups.filter((m) => !ids.includes(m.id))
  const warning = missing(chosen, colors)

  function move(id: string, delta: -1 | 1) {
    // Ids without a photo are not on screen and are dropped, so that every step is a visible one
    const shown = new Set(chosen.map((m) => m.id))
    onIds((list) => {
      const order = list.filter((x) => shown.has(x))
      const [i, j] = [order.indexOf(id), order.indexOf(id) + delta]
      if (i < 0 || j < 0 || j >= order.length) return list
      ;[order[i], order[j]] = [order[j], order[i]]
      return order
    })
  }

  async function upload(file: File) {
    const name = file.name.replace(/\.[^.]+$/, "")
    setUploading(name)
    setError(null)
    try {
      const m = await uploadMockup(file, name, MOCKUP_AREA.topOffsetMm[side])
      onChanged(m)
      onIds((list) => [...list, m.id])
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được ảnh")
    } finally {
      setUploading(null)
    }
  }

  return (
    <div className="flex flex-col gap-y-3">
      <div className="font-medium">{SIDE_LABEL[side]}</div>
      {warning && <p className="text-ui-fg-subtle text-sm">{warning}</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {chosen.map((m, i) => (
          <MockupCard
            key={m.id}
            mockup={m}
            colors={colors}
            first={i === 0}
            last={i === chosen.length - 1}
            onMove={(d) => move(m.id, d)}
            onRemove={() => onIds((list) => list.filter((id) => id !== m.id))}
            onChanged={onChanged}
          />
        ))}
        <li className="flex min-h-40 flex-col">
          <label className="bg-ui-bg-subtle hover:bg-ui-bg-subtle-hover focus-within:border-ui-border-interactive flex flex-1 cursor-pointer flex-col items-center justify-center gap-y-1 rounded-lg border border-dashed p-3 text-center text-sm">
            <span className="font-medium">{uploading ? "Đang tách áo…" : "Tải ảnh mới"}</span>
            <span className="text-ui-fg-subtle text-xs">
              {uploading ? "Mất khoảng 10 giây" : "Người mặc áo trơn trắng hoặc đen, chụp từ đầu đến hông, thấy nếp vải, tóc và tay không che ngực. File JPG hoặc PNG gốc, rộng từ 1800 px"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploading !== null}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ""
                if (file) void upload(file)
              }}
            />
          </label>
        </li>
      </ul>
      {error && <p role="alert" className="text-ui-fg-error text-sm">{error}</p>}
      {unused.length > 0 && (
        <select
          aria-label={`Thêm ảnh có sẵn, ${SIDE_LABEL[side].toLowerCase()}`}
          className="bg-ui-bg-field h-8 rounded-md border px-2 text-sm"
          value=""
          onChange={(e) => {
            const id = e.target.value
            if (id) onIds((list) => (list.includes(id) ? list : [...list, id]))
          }}
        >
          <option value="">Thêm ảnh có sẵn…</option>
          {unused.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      )}
    </div>
  )
}
