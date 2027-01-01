import { useCallback, useEffect, useState } from "react"
import { toast } from "@medusajs/ui"
import { fetchSettings, saveSettings, type EmailSettings, type EmailSettingsView, type Kind, type KindSetting, type Smtp } from "../../lib/emails"

const messageOf = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

/** What is stored, and the changes on screen that are not saved yet */
export function useEmailSettings() {
  const [view, setView] = useState<EmailSettingsView | null>(null)
  const [draft, setDraft] = useState<EmailSettings | null>(null)
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  /** Why the last save was refused. A connection fault is too long for a toast that goes away */
  const [refusal, setRefusal] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const show = (v: EmailSettingsView) => {
    setView(v)
    setDraft(v.settings)
    setPassword("")
    setError(null)
    setRefusal(null)
  }

  const load = useCallback(() => (
    fetchSettings().then(show).catch((e: unknown) => setError(messageOf(e, "Không tải được cài đặt")))
  ), [])
  useEffect(() => {
    void load()
  }, [load])

  const change = (part: Partial<EmailSettings>) => setDraft((d) => d && { ...d, ...part })
  const changeSmtp = (part: Partial<Smtp>) => setDraft((d) => d && { ...d, smtp: { ...d.smtp, ...part } })
  const changeKind = (kind: Kind, part: Partial<KindSetting>) =>
    setDraft((d) => d && { ...d, kinds: { ...d.kinds, [kind]: { ...d.kinds[kind], ...part } } })

  async function save() {
    if (!draft) return
    setSaving(true)
    setRefusal(null)
    try {
      show(await saveSettings(draft, password))
      toast.success("Đã lưu cài đặt email")
    } catch (e) {
      setRefusal(messageOf(e, "Không lưu được cài đặt"))
    } finally {
      setSaving(false)
    }
  }

  const changed = view !== null && draft !== null && (JSON.stringify(view.settings) !== JSON.stringify(draft) || password !== "")
  return { view, draft, password, error, refusal, saving, changed, load, change, changeSmtp, changeKind, setPassword, save }
}
