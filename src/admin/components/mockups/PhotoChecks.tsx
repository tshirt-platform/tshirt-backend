import { Badge } from "@medusajs/ui"
import type { CheckLine } from "../../lib/photo-checks"

const LEVEL = { bad: ["red", "Không đạt"], weak: ["orange", "Yếu"], good: ["green", "Đạt"] } as const

type Props = { lines: CheckLine[] | null; failed: boolean }

/** The measurements of a photo, with what to do about the poor ones */
export function PhotoChecks({ lines, failed }: Props) {
  if (failed) return <p className="text-ui-fg-error text-sm">Không đo được chất lượng ảnh. Hãy tự soi kỹ ngực áo trước khi duyệt.</p>
  if (!lines) return <p className="text-ui-fg-subtle text-sm" role="status">Đang đo chất lượng ảnh…</p>
  const troubles = lines.filter((l) => l.level !== "good")
  const fine = lines.filter((l) => l.level === "good")
  return (
    <section aria-label="Chất lượng ảnh" className="flex flex-col gap-y-2 text-sm">
      <h3 className="font-medium">{troubles.length ? "Hình in trên ảnh này có thể trông không thật" : "Ảnh đạt mọi phép đo"}</h3>
      <ul className="flex flex-col gap-y-2">
        {troubles.map((l) => (
          <li key={l.code} className="flex items-start gap-x-2">
            <Badge size="2xsmall" color={LEVEL[l.level][0]} className="shrink-0">{LEVEL[l.level][1]}</Badge>
            <span><strong className="font-medium">{l.name}.</strong> {l.advice}</span>
          </li>
        ))}
      </ul>
      {fine.length > 0 && <p className="text-ui-fg-subtle">Đạt: {fine.map((l) => l.name.toLowerCase()).join(", ")}.</p>}
    </section>
  )
}
