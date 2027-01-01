import { providerOf, qualityOf } from "./providers"
import type { PictureProvider, Quality } from "./provider"

/** Name of the group in the shop-settings module */
export const AI_PICTURE_SETTINGS = "ai_pictures"
export const MAX_PER_REQUEST = 4

export interface AiPictureSettings {
  enabled: boolean
  provider: string
  quality: string
  /** Pictures a customer gets to choose from */
  per_request: number
  /** Pictures a day for the whole shop */
  shop_daily: number
  /** Requests a day for one customer */
  customer_daily: number
  /** Public half of the Cloudflare Turnstile keys; empty while the bot check is off */
  bot_site_key: string
}

export const DEFAULT_SETTINGS: AiPictureSettings = {
  enabled: false, provider: "", quality: "", per_request: 2, shop_daily: 100, customer_daily: 3, bot_site_key: "",
}

export function readSettings(value: Record<string, unknown> | null | undefined): AiPictureSettings {
  const v = value ?? {}
  const text = (k: "provider" | "quality" | "bot_site_key") => (typeof v[k] === "string" ? (v[k] as string) : "")
  const count = (k: "per_request" | "shop_daily" | "customer_daily") =>
    Number.isInteger(v[k]) && (v[k] as number) > 0 ? (v[k] as number) : DEFAULT_SETTINGS[k]
  return {
    enabled: v.enabled === true, provider: text("provider"), quality: text("quality"),
    per_request: Math.min(MAX_PER_REQUEST, count("per_request")), shop_daily: count("shop_daily"), customer_daily: count("customer_daily"),
    bot_site_key: text("bot_site_key"),
  }
}

/** Each service keeps its own key, so changing the service cannot send one company's key to another */
export const secretName = (provider: string): string => `${provider}_key`

export interface Ready {
  provider: PictureProvider
  quality: Quality
  key: string
}

/** One network may take this share of the shop's day, so that one person cannot use it up for everyone */
const NETWORK_SHARE = 0.3

/** Pictures a day from one network. Many phones share one, so never less than one customer may have */
export const networkDaily = ({ shop_daily, customer_daily, per_request }: AiPictureSettings): number =>
  Math.max(customer_daily * per_request, Math.ceil(shop_daily * NETWORK_SHARE))

/** What is needed to draw, or null while the shop has not set it up or has it switched off */
export function readyOf(settings: AiPictureSettings, secrets: Record<string, string>): Ready | null {
  const provider = providerOf(settings.provider)
  const key = secrets[secretName(settings.provider)]
  return settings.enabled && provider && key ? { provider, quality: qualityOf(provider, settings.quality), key } : null
}

const VIETNAM_MS = 7 * 3600_000

/** Midnight in Vietnam, when the daily limits begin again */
export function dayStart(now = new Date()): Date {
  const local = new Date(now.getTime() + VIETNAM_MS)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - VIETNAM_MS)
}

export function monthStart(now = new Date()): Date {
  const local = new Date(now.getTime() + VIETNAM_MS)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - VIETNAM_MS)
}
