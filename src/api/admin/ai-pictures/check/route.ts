import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadSettings } from "../../../../lib/ai-pictures/deps"
import { ADMIN_MESSAGE } from "../../../../lib/ai-pictures/messages"
import { PictureError } from "../../../../lib/ai-pictures/provider"
import { providerOf } from "../../../../lib/ai-pictures/providers"
import { secretName } from "../../../../lib/ai-pictures/settings"
import { firstMessage } from "../../print-board/validators"
import { checkSchema } from "../validators"

const PATIENCE_MS = 20_000

/** Tries a key, the one typed or else the stored one, without making a picture or saving anything */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = checkSchema.safeParse(req.body ?? {})
  const provider = body.success ? providerOf(body.data.provider) : null
  if (!body.success || !provider) {
    res.status(400).json({ message: body.success ? "Hãy chọn dịch vụ." : firstMessage(body.error) })
    return
  }
  const key = body.data.key ?? (await loadSettings(req.scope)).secrets[secretName(provider.id)]
  if (!key) {
    res.json({ ok: false, message: "Chưa có khoá để thử. Hãy dán khoá API vào ô bên trên." })
    return
  }
  try {
    await provider.check(key, AbortSignal.timeout(PATIENCE_MS))
    res.json({ ok: true, message: "Dịch vụ nhận khoá này." })
  } catch (e) {
    const failure = e instanceof PictureError ? e.failure : "failed"
    req.scope.resolve("logger").warn(`AI pictures: key check: ${e instanceof Error ? e.message : String(e)}`)
    res.json({ ok: false, message: ADMIN_MESSAGE[failure] })
  }
}
