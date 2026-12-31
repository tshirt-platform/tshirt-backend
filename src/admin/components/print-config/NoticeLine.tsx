import { Button } from "@medusajs/ui"
import type { PrintForm } from "./usePrintForm"

/** Says what the form just did by itself in this section, and takes it back */
export function NoticeLine({ form, place, undoLabel }: { form: PrintForm; place: "method" | "frames"; undoLabel: string }) {
  if (form.notice?.place !== place) return null
  return (
    <div role="status" className="bg-ui-bg-subtle flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 basis-60">{form.notice.text}</span>
      <Button size="small" variant="secondary" onClick={form.undo}>{undoLabel}</Button>
    </div>
  )
}
