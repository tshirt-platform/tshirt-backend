import { useId, useState } from "react"
import { Button, Label, Text } from "@medusajs/ui"
import { adminPicture } from "../../../lib/site/file-names"
import { problemText, uploadSitePicture, type SiteUploadUse } from "../../lib/site"
import { readySitePicture } from "../../lib/site-picture"

type Props = {
  label: string
  hint: string
  use: SiteUploadUse
  value: string | null
  onChange: (url: string | null) => void
  /** The colour behind the picture, as on the store */
  background?: string
}


/** Chooses a picture and uploads it at once. What is saved with the form is its address */
export function PictureField({ label, hint, use, value, onChange, background }: Props) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const src = adminPicture(value)

  async function open(file: File) {
    setBusy(true)
    setError(null)
    try {
      onChange(await uploadSitePicture(await readySitePicture(file, use), use))
    } catch (e) {
      setError(problemText(e, "Chưa tải được ảnh này lên."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-1.5">
      <Label size="small" weight="plus" htmlFor={id}>{label}</Label>
      <div className="flex flex-wrap items-center gap-3">
        <div className="bg-ui-bg-subtle grid h-20 w-32 shrink-0 place-content-center overflow-hidden rounded-md border p-2" style={{ backgroundColor: src ? background : undefined }}>
          {src ? <img src={src} alt="" className="max-h-16 max-w-28 object-contain" /> : <Text size="xsmall" className="text-ui-fg-muted">Chưa có ảnh</Text>}
        </div>
        <div className="flex gap-2">
          <label
            className="relative bg-ui-button-neutral shadow-buttons-neutral hover:bg-ui-button-neutral-hover focus-within:shadow-buttons-neutral-focus txt-compact-small-plus inline-flex h-7 cursor-pointer items-center rounded-md px-2"
          >
            {busy ? "Đang tải lên…" : value ? "Đổi ảnh" : "Chọn ảnh"}
            <input
              id={id}
              type="file"
              accept="image/png,image/webp,image/jpeg"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = "" // so the same file can be chosen again
                if (file) void open(file)
              }}
            />
          </label>
          {value && <Button size="small" variant="transparent" disabled={busy} onClick={() => onChange(null)}>Bỏ ảnh</Button>}
        </div>
      </div>
      {error ? <p role="alert" className="text-ui-fg-error text-sm">{error}</p> : <Text size="small" className="text-ui-fg-subtle">{hint}</Text>}
    </div>
  )
}
