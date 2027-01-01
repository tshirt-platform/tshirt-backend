import type { AiPictureSettingsView } from "../../api/admin/ai-pictures/settings/route"
import type { AiPictureSettings } from "../../lib/ai-pictures/settings"
import { call, json } from "./api"

export type { AiPictureSettings, AiPictureSettingsView }
export type ServiceView = AiPictureSettingsView["providers"][number]
export type CheckResult = { ok: boolean; message: string }

export async function fetchSettings(): Promise<AiPictureSettingsView> {
  return (await call("/admin/ai-pictures/settings")).json()
}

/** An empty key means: keep the one that is stored */
export async function saveSettings(settings: AiPictureSettings, key: string): Promise<AiPictureSettingsView> {
  const body = { ...settings, ...(key.trim() ? { key: key.trim() } : {}) }
  return (await call("/admin/ai-pictures/settings", json("POST", body))).json()
}

export async function checkKey(provider: string, key: string): Promise<CheckResult> {
  const body = { provider, ...(key.trim() ? { key: key.trim() } : {}) }
  return (await call("/admin/ai-pictures/check", json("POST", body))).json()
}

/** At 150 DPI, where the editor starts to warn about a picture */
export const printCm = (pixels: number) => Math.round((pixels / 150) * 2.54)

/** Prices of one picture are fractions of a cent apart */
export const dollars = (usd: number) => `${usd.toLocaleString("vi-VN", { maximumFractionDigits: usd < 1 ? 3 : 2 })} USD`
