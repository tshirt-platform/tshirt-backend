import { useCallback, useEffect, useState } from "react"
import { checkMockup, type Mockup } from "../../lib/api"
import { checkLines, type CheckLine } from "../../lib/photo-checks"

type Result = { of: string; lines: CheckLine[] | null }

/** Measures the photo again after every change to it */
export function usePhotoChecks({ id, version }: Mockup): { lines: CheckLine[] | null; failed: boolean; retry: () => void } {
  const [result, setResult] = useState<Result | null>(null)
  const [round, setRound] = useState(0)
  const of = `${id}:${version}:${round}`
  const retry = useCallback(() => setRound((n) => n + 1), [])
  useEffect(() => {
    let left = false
    const keep = (lines: CheckLine[] | null) => !left && setResult({ of, lines })
    checkMockup(id).then((checks) => keep(checkLines(checks)), () => keep(null))
    return () => {
      left = true
    }
  }, [id, of])
  const now = result?.of === of ? result : null
  return { lines: now?.lines ?? null, failed: now !== null && now.lines === null, retry }
}
