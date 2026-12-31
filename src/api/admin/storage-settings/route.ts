import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { envBucket } from "../../../lib/design-storage"
import { storageFormSchema } from "../../../lib/storage-settings/form"
import { dropStorage, saveStorage, STALE_MESSAGE, viewStorage } from "../../../lib/storage-settings/settings"
import type ShopSettingsService from "../../../modules/shop-settings/service"

const service = (req: MedusaRequest) => req.scope.resolve<ShopSettingsService>("shopSettings")

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(await viewStorage(service(req)))
}

/** 400 names the fields to correct, 409 carries the connection test that failed */
export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const form = storageFormSchema.safeParse(req.body ?? {})
  if (!form.success) {
    res.status(400).json({ message: "Thông tin gửi lên không đúng dạng. Hãy tải lại trang" })
    return
  }
  const outcome = await saveStorage(service(req), form.data)
  if (outcome.kind === "invalid") {
    res.status(400).json({ message: "Có mục cần sửa", errors: outcome.errors })
    return
  }
  if (outcome.kind === "failed") {
    res.status(409).json({ message: "Chưa lưu vì kiểm tra kết nối không thành công", test: outcome.test })
    return
  }
  if (outcome.kind === "stale") {
    res.status(409).json({ message: STALE_MESSAGE })
    return
  }
  res.json({ storage: await viewStorage(service(req)), test: outcome.test })
}

/** Back to the settings of the environment */
export async function DELETE(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  if (process.env.NODE_ENV === "production" && !envBucket(process.env)) {
    res.status(409).json({ message: "Máy chủ không có sẵn kho lưu trữ nào, nên bỏ cài đặt này thì khách không lưu được thiết kế" })
    return
  }
  if ((await dropStorage(service(req))) === "stale") {
    res.status(409).json({ message: STALE_MESSAGE })
    return
  }
  res.json({ storage: await viewStorage(service(req)) })
}
