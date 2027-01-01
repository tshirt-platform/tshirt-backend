import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { CleanupRefused, countOf, findUnused } from "../../../../../lib/design-cleanup/run"
import { cleanupSchema } from "../../../../../lib/design-cleanup/settings"
import { getDesignStorage } from "../../../../../lib/design-storage"
import { firstMessage } from "../../../print-board/validators"

/** What a run would remove with this number of days. Removes nothing */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = cleanupSchema.pick({ days: true }).safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  try {
    const { stores } = await getDesignStorage(0)
    const { total, unused } = await findUnused(req.scope, stores, body.data.days)
    res.json({ total, ...countOf(unused) })
  } catch (e) {
    const known = e instanceof CleanupRefused
    if (!known) req.scope.resolve("logger").error(`Looking for unused designs failed: ${e instanceof Error ? e.message : String(e)}`)
    res.status(known ? 409 : 502).json({ message: known ? e.message : "Không đọc được hết kho hoặc đơn hàng. Hãy kiểm tra kết nối kho rồi thử lại." })
  }
}
