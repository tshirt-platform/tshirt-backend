import { useCallback, useState } from "react"
import type { Mockup } from "../../lib/api"

/** Runs one change to a mockup at a time and keeps what went wrong, for the screen to show */
export function useMockupTask(onChanged: (m: Mockup) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(
    async (task: () => Promise<Mockup>): Promise<Mockup | null> => {
      setBusy(true)
      setError(null)
      try {
        const changed = await task()
        onChanged(changed)
        return changed
      } catch (e) {
        setError(e instanceof Error ? e.message : "Thao tác thất bại")
        return null
      } finally {
        setBusy(false)
      }
    },
    [onChanged]
  )

  return { busy, error, run }
}
