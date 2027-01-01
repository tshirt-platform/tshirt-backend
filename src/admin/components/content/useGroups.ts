import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "@medusajs/ui"
import { fetchSite, problemText, saveGroup, type GroupName, type SiteGroups, type SiteView } from "../../lib/site"
import { useUnsavedWarning } from "./useUnsavedWarning"

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** A draft of the groups a page edits. Only those that changed are saved, each on its own */
export function useGroups<G extends GroupName>(names: readonly G[]) {
  const [view, setView] = useState<SiteView | null>(null)
  const [draft, setDraft] = useState<Pick<SiteGroups, G> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    setError(null)
    fetchSite()
      .then((found) => {
        setView(found)
        setDraft(found.groups)
      })
      .catch((e: unknown) => setError(problemText(e, "Không tải được nội dung.")))
  }, [])
  useEffect(load, [load])

  const changedNames = useMemo(() => (view && draft ? names.filter((g) => !same(view.groups[g], draft[g])) : []), [view, draft, names])
  const changed = changedNames.length > 0
  useUnsavedWarning(changed)

  const change = <K extends G>(group: K, part: Partial<SiteGroups[K]>) => setDraft((d) => d && { ...d, [group]: { ...d[group], ...part } })

  async function save(): Promise<void> {
    if (!view || !draft) return
    setSaving(true)
    try {
      for (const group of changedNames) {
        const sent = draft[group]
        const saved = await saveGroup(group, sent, view.versions[group])
        setView((v) => v && { ...v, groups: { ...v.groups, [group]: saved.value }, versions: { ...v.versions, [group]: saved.version } })
        // What was typed while it was being saved stays
        setDraft((d) => (d && same(d[group], sent) ? { ...d, [group]: saved.value } : d))
      }
      toast.success("Đã lưu", { description: "Trang cửa hàng sẽ đổi theo trong khoảng 1 phút." })
    } catch (e) {
      toast.error("Chưa lưu được", { description: problemText(e, "Hãy thử lại."), duration: 8000 })
    } finally {
      setSaving(false)
    }
  }

  const undo = () => setDraft(view?.groups ?? null)
  return { view, draft, error, saving, changed, load, change, save, undo }
}

/** What the frame around every page here needs to know */
export type Editing = Pick<ReturnType<typeof useGroups>, "error" | "saving" | "changed" | "load" | "save" | "undo"> & { ready: boolean }
