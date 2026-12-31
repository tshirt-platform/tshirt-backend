import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadSettings } from "../../../../lib/transfer/deps"
import { testWebhook, webhookAddress } from "../../../../lib/transfer/self-test"

/** Checks the webhook without any money: uses the key that is stored, so it has to be saved first */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const { webhookKey } = await loadSettings(req.scope)
  if (!webhookKey) {
    res.json({ ok: false, message: "Chưa lưu khoá webhook. Tạo khoá, bấm Lưu rồi thử lại." })
    return
  }
  res.json(await testWebhook(webhookAddress(req), webhookKey))
}
