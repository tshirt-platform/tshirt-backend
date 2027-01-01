import { useCallback, useEffect, useState } from "react"
import { toast } from "@medusajs/ui"
import { fetchSettings, saveSettings, type AiPictureSettings, type AiPictureSettingsView } from "../../lib/ai-pictures"

const messageOf = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

/** A shop that has chosen nothing yet starts with the first service there is */
function startFrom({ settings, providers }: AiPictureSettingsView): AiPictureSettings {
  const service = providers.find((p) => p.id === settings.provider) ?? providers[0]
  if (!service) return settings
  const quality = service.qualities.find((q) => q.id === settings.quality) ?? service.qualities[0]
  return { ...settings, provider: service.id, quality: quality.id }
}

/** What is stored, and the changes on screen that are not saved yet */
export function useAiPictureSettings() {
  const [view, setView] = useState<AiPictureSettingsView | null>(null)
  const [draft, setDraft] = useState<AiPictureSettings | null>(null)
  const [key, setKey] = useState("")
  const [botSecret, setBotSecret] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const show = (v: AiPictureSettingsView) => {
    setView(v)
    setDraft(startFrom(v))
    setKey("")
    setBotSecret("")
    setError(null)
  }

  const load = useCallback(() => (
    fetchSettings().then(show).catch((e: unknown) => setError(messageOf(e, "Không tải được cài đặt")))
  ), [])
  useEffect(() => {
    void load()
  }, [load])

  const change = (part: Partial<AiPictureSettings>) => setDraft((d) => d && { ...d, ...part })

  function changeService(id: string) {
    const service = view?.providers.find((p) => p.id === id)
    if (!service) return
    // A key typed for one company must never be saved for, or sent to, another
    setKey("")
    change({ provider: id, quality: service.qualities[0].id })
  }

  async function save() {
    if (!draft) return
    setSaving(true)
    try {
      show(await saveSettings(draft, key, botSecret))
      toast.success("Đã lưu cài đặt tạo ảnh AI")
    } catch (e) {
      toast.error(messageOf(e, "Không lưu được cài đặt"))
    } finally {
      setSaving(false)
    }
  }

  const changed = view !== null && draft !== null && (JSON.stringify(startFrom(view)) !== JSON.stringify(draft) || key !== "" || botSecret !== "")
  return { view, draft, key, botSecret, error, saving, changed, load, change, changeService, setKey, setBotSecret, save }
}
