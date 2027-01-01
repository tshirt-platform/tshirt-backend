import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast, usePrompt } from "@medusajs/ui"
import { GAP } from "../../../lib/site/starter-pages"
import type { PageFacts } from "../../../lib/site/placeholders"
import type { ContentPageData } from "../../../modules/content-page/service"
import { changePage, createPage, fetchPage, fetchSite, problemText, type PageView } from "../../lib/site"
import { useUnsavedWarning } from "./useUnsavedWarning"

const EMPTY: ContentPageData = { title: "", slug: "", body: "", published: false, in_footer: true, seo_title: "", seo_description: "" }
const contentOf = ({ title, slug, body, published, in_footer, seo_title, seo_description }: PageView): ContentPageData => ({ title, slug, body, published, in_footer, seo_title, seo_description })

type Loaded = { id: string; version: string | null; saved: ContentPageData; facts: PageFacts; origin: string | null }

/** One page being written. `id` is "new" for one that does not exist yet */
export function usePageEditor(id: string) {
  const isNew = id === "new"
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [draft, setDraft] = useState<ContentPageData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()
  const prompt = usePrompt()

  const load = useCallback(() => {
    setError(null)
    Promise.all([fetchSite(), isNew ? null : fetchPage(id)])
      .then(([{ groups, store_origin }, found]) => {
        const saved = found ? contentOf(found.content_page) : EMPTY
        const facts = { name: groups.brand.name, contact: groups.contact, delivery: groups.delivery.promised }
        setLoaded({ id, version: found?.content_page.version ?? null, saved, facts, origin: store_origin })
        setDraft(saved)
      })
      .catch((e: unknown) => setError(problemText(e, "Không tải được trang này.")))
  }, [id, isNew])
  useEffect(load, [load])

  const changed = Boolean(loaded && draft && JSON.stringify(loaded.saved) !== JSON.stringify(draft))
  const leaveFreely = useUnsavedWarning(changed)

  async function save(): Promise<void> {
    if (!loaded || !draft) return
    if (draft.published && draft.body.includes(GAP)) {
      const sure = await prompt({
        title: "Trang còn chỗ chưa điền",
        description: `Nội dung vẫn còn “${GAP}”. Khách sẽ thấy đúng như vậy.`,
        confirmText: "Vẫn cho khách xem",
        cancelText: "Điền tiếp",
      })
      if (!sure) return
    }
    setSaving(true)
    try {
      const page = loaded.version ? await changePage(id, loaded.version, draft) : await createPage(draft)
      const saved = contentOf(page)
      toast.success(page.published ? "Đã lưu trang" : "Đã lưu bản nháp", { description: page.published ? "Khách sẽ thấy trong khoảng 1 phút." : "Khách chưa thấy trang này." })
      if (isNew) {
        leaveFreely()
        navigate(`/content/pages/${page.id}`, { replace: true })
        return
      }
      setLoaded({ ...loaded, version: page.version, saved })
      // What was typed while it was being saved stays
      setDraft((now) => (now === draft ? saved : now))
    } catch (e) {
      toast.error("Chưa lưu được", { description: problemText(e, "Hãy thử lại."), duration: 8000 })
    } finally {
      setSaving(false)
    }
  }

  return {
    isNew, loaded, draft, error, saving, changed, load, save,
    undo: () => setDraft(loaded?.saved ?? null),
    change: (part: Partial<ContentPageData>) => setDraft((d) => d && { ...d, ...part }),
  }
}
