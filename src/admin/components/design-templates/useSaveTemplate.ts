import { useState } from "react"
import { toast } from "@medusajs/ui"
import type { GarmentColor } from "@tshirt-platform/shared"
import { draftOf, draftProblem, type Draft, type Start } from "../../lib/template-form"
import { looksDifferent, type DraftLine } from "../../lib/template-lines"
import type { ReadyPicture } from "../../lib/template-picture"
import { changeTemplate, createTemplate, uploadPicture, type ProductChoice, type TemplateBody, type TemplateLine } from "../../lib/templates"

type Work = {
  start: Start
  kind: "text" | "picture"
  draft: Draft
  picture: ReadyPicture | null
  cloth: GarmentColor
  /** Null while they are not all known, when a missing one may just not have been loaded */
  products: ProductChoice[] | null
  finalLines: (lines: DraftLine[]) => Promise<TemplateLine[]>
  toPicture: (lines: TemplateLine[], cloth: GarmentColor) => Promise<Blob | null>
}

async function content({ start, kind, draft, picture, cloth, finalLines, toPicture }: Work): Promise<Partial<TemplateBody>> {
  if (kind === "text") {
    // Its small picture is still right, and there may be no store to make another
    if (start.mode === "edit" && start.template.thumb_version && !looksDifferent(draft, draftOf(start))) return {}
    const lines = await finalLines(draft.lines)
    const small = await toPicture(lines, cloth)
    // The words matter more than their little picture in the admin list
    return { lines, thumb_key: small && (await uploadPicture(small, "thumb").catch(() => null)) }
  }
  if (!picture) return {}
  const [picture_key, thumb_key] = await Promise.all([uploadPicture(picture.full, "picture"), uploadPicture(picture.thumb, "thumb")])
  return { picture_key, thumb_key }
}

/** Uploads what has to be uploaded, then saves the template */
export function useSaveTemplate(onSaved: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(work: Work): Promise<void> {
    const { start, kind, draft, picture, products } = work
    const problem = draftProblem(draft, kind, picture !== null || start.mode !== "new")
    setError(problem)
    if (problem) return
    setBusy(true)
    try {
      const there = draft.product_ids.filter((id) => !products || products.some((p) => p.id === id))
      if (draft.limited && draft.product_types.length + there.length === 0) throw new Error("Sản phẩm đã chọn không còn nữa. Hãy chọn sản phẩm khác.")
      const body: TemplateBody = {
        name: draft.name.trim(),
        cloth: draft.cloth,
        is_visible: draft.is_visible,
        product_types: draft.limited ? draft.product_types : [],
        product_ids: draft.limited ? there : [],
        ...(await content(work)),
      }
      if (start.mode === "edit") await changeTemplate(start.template.id, body)
      else await createTemplate({ ...body, kind, ...(start.mode === "copy" ? { copy_of: start.template.id } : {}) })
      toast.success("Đã lưu mẫu", {
        description: body.is_visible ? "Khách sẽ thấy trong khoảng 1 phút." : "Mẫu đang ẩn, khách chưa thấy.",
      })
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa lưu được mẫu.")
    } finally {
      setBusy(false)
    }
  }
  return { save, busy, error }
}
