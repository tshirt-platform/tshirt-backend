import { createHash, createHmac, timingSafeEqual } from "node:crypto"

const MAX_DRIFT_SECONDS = 5 * 60

export interface SignedHeaders {
  signature?: string
  timestamp?: string
  authorization?: string
}

const digest = (s: string) => createHash("sha256").update(s).digest()
/** Hashing first makes both sides the same length, so not even the length of the key shows in the timing */
const same = (a: string, b: string): boolean => timingSafeEqual(digest(a), digest(b))

export const sign = (key: string, timestamp: string, body: Buffer | string): string =>
  `sha256=${createHmac("sha256", key).update(`${timestamp}.`).update(body).digest("hex")}`

/** Whether the request carries anything worth checking, before the key is even looked up */
export const looksSigned = (h: SignedHeaders): boolean =>
  Boolean(h.signature && h.timestamp) || /^apikey \S/i.test(h.authorization ?? "")

/** Both ways SePay can prove itself use the shop's one key. Without a key nothing passes */
export function isFromSepay(key: string | undefined, h: SignedHeaders, body: Buffer, now = Date.now()): boolean {
  if (!key) return false
  if (h.signature && h.timestamp) {
    if (!/^\d{1,12}$/.test(h.timestamp)) return false
    if (Math.abs(now / 1000 - Number(h.timestamp)) > MAX_DRIFT_SECONDS) return false
    return same(sign(key, h.timestamp, body), h.signature.trim().toLowerCase())
  }
  const given = /^apikey (.+)$/i.exec(h.authorization ?? "")?.[1]
  return given !== undefined && same(given.trim(), key)
}
