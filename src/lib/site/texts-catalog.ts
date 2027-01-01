import { z } from "zod"
import { storeOrigins } from "../design-templates/store-origins"
import { MAX_TEXT, type CatalogText } from "./texts"

export const TEXT_KEY = /^[a-zA-Z][\w.-]{0,119}$/
const PATIENCE_MS = 6_000
const MAX_BYTES = 5 * 1024 * 1024
/** Changes only with a new version of the store, and saving right after opening the page asks again */
const KEEP_MS = 30_000

const catalogSchema = z.object({
  texts: z
    .array(z.object({ key: z.string().regex(TEXT_KEY), text: z.string().max(MAX_TEXT), place: z.string().max(200), hint: z.string().max(500).nullish().transform((h) => h ?? undefined) }))
    .max(5000),
})

let kept: { texts: CatalogText[]; at: number } | null = null
export const forgetCatalog = (): void => {
  kept = null
}

async function readLimited(res: Response): Promise<string> {
  const parts: Uint8Array[] = []
  let size = 0
  for await (const part of res.body ?? []) {
    size += part.length
    if (size > MAX_BYTES) throw new Error("the answer is too large")
    parts.push(part)
  }
  return Buffer.concat(parts).toString("utf8")
}

async function ask(origin: string): Promise<CatalogText[]> {
  const res = await fetch(`${origin}/api/texts-catalog`, { signal: AbortSignal.timeout(PATIENCE_MS), redirect: "error", headers: { accept: "application/json" } })
  if (!res.ok) throw new Error(`status ${res.status}`)
  const { texts } = catalogSchema.parse(JSON.parse(await readLimited(res)))
  return [...new Map(texts.map((t) => [t.key, t])).values()]
}

/** Every text of the store's interface, asked of the store itself. Null when none of its addresses answers */
export async function loadCatalog(origins = storeOrigins()): Promise<CatalogText[] | null> {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.texts
  for (const origin of origins) {
    try {
      const texts = await ask(origin)
      kept = { texts, at: Date.now() }
      return texts
    } catch (e) {
      console.warn(`[site] no texts from ${origin}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return null
}
