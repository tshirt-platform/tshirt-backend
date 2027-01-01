import { useEffect, useState } from "react"
import { fetchSite } from "../../lib/site"

/** What the shop calls each font, by id ("Trình thiết kế"). Without an answer the ids are names as well */
export function useFontNames(): Record<string, string> {
  const [names, setNames] = useState<Record<string, string>>({})
  useEffect(() => {
    fetchSite().then(({ groups }) => setNames(Object.fromEntries(groups.design.fonts.map((f) => [f.id, f.name]))), () => undefined)
  }, [])
  return names
}
