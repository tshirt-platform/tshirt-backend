import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { forgetPlace, STALE_MESSAGE, viewStorage } from "../../../../lib/storage-settings/settings"
import type ShopSettingsService from "../../../../modules/shop-settings/service"

const bodySchema = z.object({ address: z.string().min(1).max(500) })

/** Stops reading older files from a former bucket. The bucket itself is left as it is */
export async function DELETE(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = bodySchema.safeParse(req.body)
  if (!body.success) {
    res.status(400).json({ message: "Thiếu địa chỉ cần bỏ" })
    return
  }
  const service = req.scope.resolve<ShopSettingsService>("shopSettings")
  if ((await forgetPlace(service, body.data.address)) === "stale") {
    res.status(409).json({ message: STALE_MESSAGE })
    return
  }
  res.json({ storage: await viewStorage(service) })
}
