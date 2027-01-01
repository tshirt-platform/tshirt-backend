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
export async function saveSettings(settings: AiPictureSettings, key: string, botSecret: string): Promise<AiPictureSettingsView> {
  const body = {
    ...settings,
    ...(key.trim() ? { key: key.trim() } : {}),
    // Without its public half the secret has no use
    ...(botSecret.trim() ? { bot_secret: botSecret.trim() } : settings.bot_site_key ? {} : { bot_secret: null }),
  }
  return (await call("/admin/ai-pictures/settings", json("POST", body))).json()
}

export async function checkKey(provider: string, key: string): Promise<CheckResult> {
  const body = { provider, ...(key.trim() ? { key: key.trim() } : {}) }
  return (await call("/admin/ai-pictures/check", json("POST", body))).json()
}

/** Up to this side a picture is drawn again at print size once it is ordered, and prints twice as wide. As in tshirt-store */
const REDRAWN_UP_TO = 1300
/** At 150 DPI, where the editor starts to warn about a picture */
export const printCm = (pixels: number) => Math.round(((pixels * (pixels <= REDRAWN_UP_TO ? 2 : 1)) / 150) * 2.54)

/** Prices of one picture are fractions of a cent apart */
export const dollars = (usd: number) => `${usd.toLocaleString("vi-VN", { maximumFractionDigits: usd < 1 ? 3 : 2 })} USD`
