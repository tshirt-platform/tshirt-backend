import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { storageFormSchema } from "../../../../lib/storage-settings/form"
import { testStorage } from "../../../../lib/storage-settings/settings"
import type ShopSettingsService from "../../../../modules/shop-settings/service"

/** Tries the settings on the page without saving them. A failed test is still an answer, so it comes with 200 */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const form = storageFormSchema.safeParse(req.body ?? {})
  if (!form.success) {
    res.status(400).json({ message: "Thông tin gửi lên không đúng dạng. Hãy tải lại trang" })
    return
  }
  const outcome = await testStorage(req.scope.resolve<ShopSettingsService>("shopSettings"), form.data)
  if ("errors" in outcome) res.status(400).json({ message: "Có mục cần sửa", errors: outcome.errors })
  else res.json(outcome)
}
