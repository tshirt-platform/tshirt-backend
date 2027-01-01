import { useCallback, useEffect, useState } from "react"
import { toast } from "@medusajs/ui"
import { deletePage, listPages, moved, orderPages, problemText, type PageSummary } from "../../lib/site"

/** The shop's pages and what can be done with them from the list */
export function usePages() {
  const [data, setData] = useState<{ pages: PageSummary[]; origin: string | null } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reload = useCallback(async () => {
    try {
      const { content_pages, store_origin } = await listPages()
      setData({ pages: content_pages, origin: store_origin })
      setError(null)
    } catch (e) {
      setError(problemText(e, "Không tải được danh sách trang."))
    }
  }, [])
  useEffect(() => void reload(), [reload])

  /** Shows the result at once, then what the server made of it */
  async function run(pages: PageSummary[], work: () => Promise<void>, done?: string) {
    setData((d) => d && { ...d, pages })
    setBusy(true)
    try {
      await work()
      if (done) toast.success(done)
    } catch (e) {
      toast.error("Chưa làm được", { description: problemText(e, "Hãy thử lại.") })
    }
    await reload()
    setBusy(false)
  }

  const pages = data?.pages ?? []
  return {
    data,
    error,
    busy,
    reload,
    move: (at: number, by: -1 | 1) => {
      const next = moved(pages, at, by)
      return run(next, () => orderPages(next.map((p) => p.id)))
    },
    remove: ({ id, title }: PageSummary) => run(pages.filter((p) => p.id !== id), () => deletePage(id), `Đã xoá trang “${title}”`),
  }
}
