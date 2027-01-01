import { useCallback, useEffect, useState } from "react"
import { toast } from "@medusajs/ui"
import { fetchTiers, fromDraft, saveTiers, toDraft, type Draft, type QuantityTiers } from "../../lib/quantity-discounts"

const messageOf = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

export function useQuantityDiscounts() {
  const [saved, setSaved] = useState<QuantityTiers | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const show = (s: QuantityTiers) => {
    setSaved(s)
    setDraft(toDraft(s))
    setError(null)
  }
  const load = useCallback(() => (
    fetchTiers().then(show).catch((e: unknown) => setError(messageOf(e, "Không tải được cài đặt")))
  ), [])
  useEffect(() => void load(), [load])

  const change = (part: Partial<Draft>) => setDraft((d) => d && { ...d, ...part })

  async function save() {
    if (!draft) return
    setSaving(true)
    try {
      show(await saveTiers(fromDraft(draft)))
      toast.success("Đã lưu mức giảm theo số lượng")
    } catch (e) {
      toast.error(messageOf(e, "Không lưu được"))
    } finally {
      setSaving(false)
    }
  }

  const changed = saved !== null && draft !== null && JSON.stringify(saved) !== JSON.stringify(fromDraft(draft))
  return { draft, error, saving, changed, load, change, save }
}
