import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "@medusajs/ui"
import type { CatalogText } from "../../../lib/site/texts"
import { fetchTexts, problemText, saveTexts, type TextsView } from "../../lib/site"
import { changesOf, firstProblem, withWording, type Draft } from "../../lib/site-texts"
import { useUnsavedWarning } from "./useUnsavedWarning"

/** The store's texts and the shop's own wordings of them */
export function useTexts() {
  const [view, setView] = useState<TextsView | null>(null)
  const [draft, setDraft] = useState<Draft>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    setError(null)
    fetchTexts()
      .then((found) => {
        setView(found)
        setDraft(found.texts)
      })
      .catch((e: unknown) => setError(problemText(e, "Không tải được chữ trên giao diện.")))
  }, [])
  useEffect(load, [load])

  const changes = useMemo(() => changesOf(view?.texts ?? {}, draft), [view, draft])
  const count = Object.keys(changes).length
  useUnsavedWarning(count > 0)

  const write = useCallback((text: CatalogText, value: string) => setDraft((d) => withWording(d, text, value)), [])
  const clear = useCallback((keys: string[]) => setDraft((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !keys.includes(k)))), [])

  async function save(): Promise<void> {
    const wrong = firstProblem(view?.catalog ?? [], draft)
    if (wrong) {
      toast.error("Chưa lưu được", { description: `“${wrong.text.text.slice(0, 60)}”: ${wrong.problem}`, duration: 8000 })
      return
    }
    setSaving(true)
    try {
      const texts = await saveTexts(changes)
      setView((v) => v && { ...v, texts })
      // What was typed while it was being saved stays, and so does what someone else saved just before
      setDraft((d) => (d === draft ? texts : d))
      toast.success("Đã lưu", { description: "Trang cửa hàng sẽ đổi theo trong khoảng 1 phút." })
    } catch (e) {
      toast.error("Chưa lưu được", { description: problemText(e, "Hãy thử lại."), duration: 8000 })
    } finally {
      setSaving(false)
    }
  }

  return { view, draft, error, saving, count, load, write, clear, save, undo: () => setDraft(view?.texts ?? {}) }
}
