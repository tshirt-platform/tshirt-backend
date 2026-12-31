import { designKeyOf, readDesignFile } from "../../lib/design-storage"
import { download } from "../../lib/download"

export class DisallowedFileUrlError extends Error {}

/** Other origins design files may be downloaded from, on top of the storage this shop uses or has used */
export function allowedFileOrigins(
  raw: string | undefined = process.env.DESIGN_FILE_ORIGINS
): string[] {
  const configured = (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  // One mistyped entry must not keep every package from being made
  if (configured.length > 0) return configured.filter((o) => URL.canParse(o)).map((o) => new URL(o).origin)
  return process.env.NODE_ENV === "production" ? [] : ["http://localhost:3000"]
}

/**
 * Design URLs come from cart metadata a customer can edit, so the server only
 * fetches from known origins; anything else would let an order probe internal hosts.
 */
export function isAllowedFileUrl(url: string, origins: string[]): boolean {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false
  if (parsed.username || parsed.password) return false
  return origins.includes(parsed.origin)
}

/**
 * A design file behind one of the shop's own storage addresses is looked up by its key, never by
 * the address: that keeps working after the shop moves to another bucket, and opens no other path.
 */
export async function fetchDesignFile(
  url: string,
  origins: string[] = allowedFileOrigins()
): Promise<Uint8Array> {
  const key = await designKeyOf(url)
  if (key) {
    const bytes = await readDesignFile(key)
    if (!bytes) throw new Error(`No stored file for ${url}`)
    return new Uint8Array(bytes)
  }

  if (!isAllowedFileUrl(url, origins)) {
    throw new DisallowedFileUrlError(`File URL is not on an allowed origin: ${url}`)
  }
  return download(url)
}
