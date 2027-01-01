import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadSite, readTexts, settingsOf, TEXTS_KEY } from "../../../../lib/site/load"
import { overrideProblem, type CatalogText } from "../../../../lib/site/texts"
import { loadCatalog } from "../../../../lib/site/texts-catalog"
import { firstMessage } from "../../print-board/validators"
import { textsSchema } from "../validators"

const UNREACHABLE = "Chưa đọc được danh sách chữ từ trang cửa hàng. Hãy kiểm tra trang cửa hàng có đang chạy không rồi thử lại. Chữ đã lưu vẫn còn nguyên."

/** The store's texts next to what the shop made of them. `catalog` is null while the store does not answer */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const [catalog, { texts }] = await Promise.all([loadCatalog(), loadSite(req.scope)])
  res.json({ catalog, texts, message: catalog ? null : UNREACHABLE })
}

function problemOf(changes: [string, string | null][], catalog: CatalogText[]): string | null {
  const known = new Map(catalog.map((t) => [t.key, t]))
  for (const [key, text] of changes) {
    if (text === null) continue
    const original = known.get(key)
    if (!original) return `Trang cửa hàng không có chữ “${key}”.`
    const problem = overrideProblem(text, original.text)
    if (problem) return `“${original.text.slice(0, 60)}”: ${problem}`
  }
  return null
}

/** Changes the texts named and leaves the others, so two people can work on them at the same time */
export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = textsSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const changes = Object.entries(body.data.changes)
  if (changes.some(([, text]) => text !== null)) {
    const catalog = await loadCatalog()
    const problem = catalog ? problemOf(changes, catalog) : UNREACHABLE
    if (problem) {
      res.status(catalog ? 400 : 503).json({ message: problem })
      return
    }
  }
  await settingsOf(req.scope).change(TEXTS_KEY, (saved) =>
    Object.fromEntries(Object.entries({ ...readTexts(saved), ...body.data.changes }).filter(([, text]) => text !== null))
  )
  res.json({ texts: (await loadSite(req.scope)).texts })
}
