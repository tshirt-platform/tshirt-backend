import { storeOrigins } from "../design-templates/store-origins"
import { isPrivateHost } from "../public-host"
import type { EmailSettings } from "./settings"

/** One plain address. Anything that could be read as two, or carries a name, is refused */
const EMAIL = /^[^\s@<>()[\]\\,;:"\u0000-\u001f\u007f]{1,64}@[a-z0-9\u00a1-\uffff-]+(\.[a-z0-9\u00a1-\uffff-]+)+$/i
export const isEmail = (v: unknown): v is string => typeof v === "string" && v.length <= 254 && EMAIL.test(v)

/** The store's public address as STORE_CORS names it. A local one only counts when there is no other */
export function storeFromCors(cors: string | undefined = process.env.STORE_CORS): string | null {
  const origins = storeOrigins(cors)
  return origins.find((o) => o.startsWith("https:") && !isPrivateHost(new URL(o).hostname))
    ?? origins.find((o) => !isPrivateHost(new URL(o).hostname)) ?? origins[0] ?? null
}

export const storeUrlOf = (settings: Pick<EmailSettings, "store_url">): string | null => settings.store_url || storeFromCors()

/** The page asks for the email the order was placed with, so the link carries nothing but the number */
export const orderLink = (store: string, displayId: number): string => `${store}/orders/${displayId}`

/** The payment page opens by the order's long id alone and shows amounts, never a name or an address */
export const paymentLink = (store: string, orderId: string): string => `${store}/orders/${encodeURIComponent(orderId)}/payment`

const backend = (): string => (process.env.BACKEND_PUBLIC_URL || "http://localhost:9000").replace(/\/+$/, "")
export const adminOrderLink = (orderId: string): string => `${backend()}/app/orders/${encodeURIComponent(orderId)}`

/** Gmail and Outlook draw no SVG, and a logo that does not load is worse than the name in letters */
export function logoOf(url: string | null, store: string): string | null {
  if (!url || !/\.(png|jpe?g|gif|webp)(\?|$)/i.test(url)) return null
  const full = /^\/(?!\/)/.test(url) ? store + url : url
  return /^https?:\/\//i.test(full) ? full : null
}
