import { useEffect, useMemo, useState } from "react"
import { Button, FocusModal, usePrompt } from "@medusajs/ui"
import type { GarmentColor } from "@tshirt-platform/shared"
import { clothPair, draftOf, type Draft, type Start } from "../../lib/template-form"
import { measured, readingOrder } from "../../lib/template-lines"
import type { ReadyPicture } from "../../lib/template-picture"
import { clothOf, MAX_PRODUCTS, pictureUrl, type ProductChoice } from "../../lib/templates"
import { AboutFields } from "./AboutFields"
import { LinesEditor } from "./LinesEditor"
import { PictureEditor, PicturePreview } from "./PictureEditor"
import { PreviewPane } from "./PreviewPane"
import { usePreviewFrame } from "./usePreviewFrame"
import { useSaveTemplate } from "./useSaveTemplate"

type Props = {
  start: Start
  origins: string[]
  colors: GarmentColor[]
  products: ProductChoice[]
  onClose: () => void
  onSaved: () => void
}

const TITLE = { edit: "Sửa mẫu", copy: "Mẫu mới từ bản sao", new: "Mẫu mới" }
const NONE: string[] = []

/** A full screen to change one template, with the finished picture next to it */
export function TemplateEditor({ start, origins, colors, products, onClose, onSaved }: Props) {
  const kind = start.mode === "new" ? start.kind : start.template.kind
  const [first] = useState<Draft>(() => draftOf(start))
  const [draft, setDraft] = useState(first)
  const [order, setOrder] = useState(() => readingOrder(first.lines))
  const [picture, setPicture] = useState<ReadyPicture | null>(null)
  const prompt = usePrompt()
  const { save, busy, error } = useSaveTemplate(onSaved)

  const cloth = clothOf(draft.cloth, colors)
  const cloths = useMemo(() => clothPair(cloth), [cloth])
  const preview = usePreviewFrame(kind === "text" ? origins : NONE, draft.lines, cloths)
  const stored = start.mode === "new" ? null : pictureUrl(start.template)

  useEffect(() => () => {
    if (picture) URL.revokeObjectURL(picture.url)
  }, [picture])

  // Words changed before the store could say how high the old ones were
  const { heightOf, finalLines, toPicture } = preview
  useEffect(() => {
    setDraft((d) => (d.lines.some((l) => l.original && heightOf(l)) ? { ...d, lines: d.lines.map((l) => measured(l, heightOf(l))) } : d))
  }, [heightOf])

  const change = (part: Partial<Draft>) => setDraft((d) => ({ ...d, ...part }))

  async function close() {
    if (busy) return
    const dirty = picture !== null || JSON.stringify(draft) !== JSON.stringify(first)
    const leave = !dirty || (await prompt({
      title: "Bỏ các thay đổi?",
      description: "Những gì vừa sửa chưa được lưu.",
      confirmText: "Bỏ thay đổi",
      cancelText: "Sửa tiếp",
    }))
    if (leave) onClose()
  }

  const all = products.length > 0 && products.length < MAX_PRODUCTS ? products : null
  const submit = () => void save({ start, kind, draft, picture, cloth, products: all, finalLines, toPicture })

  return (
    <FocusModal open onOpenChange={(open) => !open && void close()}>
      <FocusModal.Content>
        <FocusModal.Header>
          <Button size="small" isLoading={busy} onClick={submit}>Lưu mẫu</Button>
        </FocusModal.Header>
        <FocusModal.Body className="overflow-y-auto">
          <div className="mx-auto grid max-w-6xl items-start gap-x-8 gap-y-6 p-4 md:p-6 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <FocusModal.Title className="text-lg font-medium">{TITLE[start.mode]}</FocusModal.Title>
              <FocusModal.Description className="text-ui-fg-subtle text-sm">
                Khách thấy mẫu ở trang chủ và trong trang thiết kế, rồi tự sửa tiếp theo ý họ.
              </FocusModal.Description>
              {error && <p role="alert" className="text-ui-fg-error mt-2 text-sm">{error}</p>}
            </div>
            <aside className="bg-ui-bg-base sticky top-0 z-10 -mx-4 flex flex-col gap-y-1 px-4 py-2 lg:order-last lg:mx-0 lg:p-0 lg:top-6">
              {kind === "text" ? <PreviewPane preview={preview} /> : <PicturePreview src={picture?.url ?? stored} cloths={cloths} />}
              <p className="text-ui-fg-subtle text-xs">Trên vải {cloths[0].name.toLowerCase()} và vải {cloths[1].name.toLowerCase()}.{kind === "text" && " Màu chữ tự đổi nếu chìm vào vải."}</p>
            </aside>
            <div className="flex min-w-0 flex-col gap-y-8">
              {kind === "text" ? (
                <LinesEditor
                  lines={draft.lines}
                  heightOf={preview.heightOf}
                  autoFocus={start.mode !== "edit"}
                  order={order}
                  onOrder={setOrder}
                  onChange={(next) => setDraft((d) => ({ ...d, lines: next(d.lines) }))}
                />
              ) : (
                <PictureEditor current={stored} chosen={picture} onChosen={setPicture} />
              )}
              <AboutFields draft={draft} colors={colors} products={products} onChange={change} />
            </div>
          </div>
        </FocusModal.Body>
      </FocusModal.Content>
    </FocusModal>
  )
}
