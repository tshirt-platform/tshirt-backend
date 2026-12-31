import { useCallback, useEffect, useState } from "react"
import { toast } from "@medusajs/ui"
import {
  fetchSettings, saveSettings, type NewKeys, type PaymentSettings, type PaymentSettingsView,
} from "../../lib/payments"

const NO_KEYS: NewKeys = { webhook_key: "", api_token: "" }
const messageOf = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

/** What is stored, and the changes on screen that are not saved yet */
export function usePaymentSettings() {
  const [view, setView] = useState<PaymentSettingsView | null>(null)
  const [draft, setDraft] = useState<PaymentSettings | null>(null)
  const [keys, setKeys] = useState<NewKeys>(NO_KEYS)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const show = (v: PaymentSettingsView) => {
    setView(v)
    setDraft(v.settings)
    setKeys(NO_KEYS)
    setError(null)
  }

  const load = useCallback(() => (
    fetchSettings().then(show).catch((e: unknown) => setError(messageOf(e, "Không tải được cài đặt")))
  ), [])
  useEffect(() => {
    void load()
  }, [load])

  /** Only the times and hints, so that text being typed stays */
  const refresh = useCallback(() => fetchSettings().then(setView).catch(() => undefined), [])

  const change = (part: Partial<PaymentSettings>) => setDraft((d) => d && { ...d, ...part })
  const changeKeys = (part: Partial<NewKeys>) => setKeys((k) => ({ ...k, ...part }))

  async function save() {
    if (!draft) return
    setSaving(true)
    try {
      show(await saveSettings(draft, keys))
      toast.success("Đã lưu cài đặt thanh toán")
    } catch (e) {
      toast.error(messageOf(e, "Không lưu được cài đặt"))
    } finally {
      setSaving(false)
    }
  }

  const changed = view !== null && draft !== null
    && (JSON.stringify(view.settings) !== JSON.stringify(draft) || Boolean(keys.webhook_key || keys.api_token))
  return { view, draft, keys, error, saving, changed, load, refresh, change, changeKeys, save }
}
