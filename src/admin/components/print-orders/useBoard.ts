import { useCallback, useEffect, useRef, useState } from "react"
import { fetchBoard, type BoardPage } from "../../lib/print-board"

/** One page of the board. The previous page stays up while the next one loads. */
export function useBoard(status: string, q: string, page: number) {
  const [data, setData] = useState<BoardPage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const latest = useRef(0)
  // Read when a request starts: an action begun on one tab may finish on another
  const filter = useRef({ status, q, page })

  const reload = useCallback(async () => {
    // A slow answer to an earlier filter must not replace a newer one
    const request = ++latest.current
    setLoading(true)
    try {
      const result = await fetchBoard(filter.current)
      if (request !== latest.current) return
      setData(result)
      setError(null)
    } catch (e) {
      if (request === latest.current) setError(e instanceof Error ? e.message : "Không tải được danh sách")
    } finally {
      if (request === latest.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    filter.current = { status, q, page }
    void reload()
  }, [status, q, page, reload])

  return { data, error, loading, reload }
}
