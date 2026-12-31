import { useCallback, useEffect, useState } from "react"
import { toast } from "@medusajs/ui"
import { movedIds } from "../../lib/template-form"
import { changeTemplate, deleteTemplate, listProducts, listTemplates, orderTemplates, type ProductChoice, type Template } from "../../lib/templates"

type Loaded = { templates: Template[]; origins: string[]; products: ProductChoice[] }

const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback)

/** The shop's templates and what can be done with them from the list */
export function useTemplates() {
  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reload = useCallback(async () => {
    try {
      // Without the products only the names of the chosen ones are missing
      const [list, products] = await Promise.all([listTemplates(), listProducts().catch(() => [])])
      setData({ templates: list.design_templates, origins: list.store_origins, products })
      setError(null)
    } catch (e) {
      setError(message(e, "Không tải được danh sách mẫu."))
    }
  }, [])
  useEffect(() => void reload(), [reload])

  /** Shows the result at once, then what the server made of it */
  async function run(shown: (templates: Template[]) => Template[], work: () => Promise<void>, done?: string) {
    setData((d) => d && { ...d, templates: shown(d.templates) })
    setBusy(true)
    try {
      await work()
      if (done) toast.success(done, { description: "Cửa hàng sẽ đổi theo trong khoảng 1 phút." })
    } catch (e) {
      toast.error("Chưa làm được", { description: message(e, "Hãy thử lại.") })
    }
    await reload()
    setBusy(false)
  }

  return {
    data,
    error,
    busy,
    reload,
    toggle: ({ id, name, is_visible }: Template) =>
      run(
        (all) => all.map((t) => (t.id === id ? { ...t, is_visible: !is_visible } : t)),
        () => changeTemplate(id, { is_visible: !is_visible }),
        is_visible ? `Đã ẩn mẫu “${name}”` : `Khách đã thấy mẫu “${name}”`
      ),
    move: ({ id }: Template, to: -1 | 1 | "first") => {
      const ids = movedIds((data?.templates ?? []).map((t) => t.id), id, to)
      return run((all) => ids.flatMap((x) => all.find((t) => t.id === x) ?? []), () => orderTemplates(ids))
    },
    remove: ({ id, name }: Template) => run((all) => all.filter((t) => t.id !== id), () => deleteTemplate(id), `Đã xoá mẫu “${name}”`),
  }
}
