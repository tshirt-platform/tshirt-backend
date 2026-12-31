import { useEffect, useState } from "react"
import { Heading, Text } from "@medusajs/ui"
import type { GarmentColor } from "@tshirt-platform/shared"
import { factsOf, pictureNotes, readyPicture, type PictureFacts, type ReadyPicture } from "../../lib/template-picture"

type Props = {
  /** Address of the picture the template has now */
  current: string | null
  chosen: ReadyPicture | null
  onChosen: (picture: ReadyPicture) => void
}

export function PictureEditor({ current, chosen, onChosen }: Props) {
  const [stored, setStored] = useState<PictureFacts | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const facts = chosen ?? stored

  useEffect(() => {
    if (!current) return
    let left = false
    factsOf(current).then((f) => !left && setStored(f), (e: Error) => !left && setError(e.message))
    return () => {
      left = true
    }
  }, [current])

  async function open(file: File) {
    setBusy(true)
    setError(null)
    try {
      onChosen(await readyPicture(file))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không đọc được ảnh này.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-y-3">
      <Heading level="h2">Ảnh</Heading>
      <label
        className="bg-ui-bg-subtle hover:bg-ui-bg-subtle-hover focus-within:border-ui-border-interactive flex min-h-24 cursor-pointer flex-col items-center justify-center gap-y-1 rounded-lg border border-dashed p-4 text-center text-sm"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const file = e.dataTransfer.files[0]
          if (file && !busy) void open(file)
        }}
      >
        <span className="font-medium">{busy ? "Đang đọc ảnh…" : facts ? "Đổi ảnh khác" : "Chọn ảnh hoặc kéo thả vào đây"}</span>
        <span className="text-ui-fg-subtle text-xs">PNG nền trong suốt là đẹp nhất. Nhận cả WebP và JPG</span>
        <input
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
      {error && <p role="alert" className="text-ui-fg-error text-sm">{error}</p>}
      {facts && (
        <ul className="flex flex-col gap-y-1" aria-live="polite">
          {pictureNotes(facts).map((n) => (
            <li key={n.text}>
              <Text size="small" className={n.good ? "text-ui-fg-subtle" : "text-ui-tag-orange-text"}>{n.good ? "✓" : "!"} {n.text}</Text>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** The picture on both cloths, as large as the store's own cards show it */
export function PicturePreview({ src, cloths }: { src: string | null; cloths: GarmentColor[] }) {
  return (
    <div className="flex aspect-[2/1] w-full overflow-hidden rounded-lg border">
      {cloths.map((c) => (
        <div key={c.name} className="grid flex-1 place-content-center" style={{ backgroundColor: c.hex }}>
          {src && <img src={src} alt="" className="mx-auto aspect-square w-[72%] object-contain" />}
        </div>
      ))}
    </div>
  )
}
