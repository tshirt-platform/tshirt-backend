import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BOT_SECRET, isPerson } from "../../../lib/ai-pictures/bot-check"
import { addressMark, loadSettings, pictureJobs } from "../../../lib/ai-pictures/deps"
import { drawPictures } from "../../../lib/ai-pictures/draw"
import { FAILURE_MESSAGE, REFUSAL_MESSAGE } from "../../../lib/ai-pictures/messages"
import { brandIn, printPrompt, requestSchema } from "../../../lib/ai-pictures/prompt"
import { dayStart, networkDaily } from "../../../lib/ai-pictures/settings"
import { viewJob } from "../../../lib/ai-pictures/view"
import { clientKey } from "../../../lib/rate-limit"
import { firstMessage } from "../../admin/print-board/validators"

/** Many phones share one address on a mobile network, so this is well above what one person does */
const ADDRESS_HOURLY = 12
/** Keeps a rush within the speed limits of a new account at a service, and its big pictures within this server's memory */
const AT_ONCE = 6

/** Whether the editor shows the tool */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const { settings, secrets, ready } = await loadSettings(req.scope)
  res.setHeader("Cache-Control", "no-store")
  res.json({ offered: ready !== null, per_request: settings.per_request, bot_check: secrets[BOT_SECRET] && settings.bot_site_key ? settings.bot_site_key : null })
}

/** Starts drawing and answers at once; the editor then asks for the job until it is done */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = requestSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const { request_key, visitor, prompt, cloth, bot_token } = body.data
  const { settings, secrets, ready } = await loadSettings(req.scope)
  if (!ready) {
    res.status(503).json({ message: FAILURE_MESSAGE.bad_key })
    return
  }
  const brand = brandIn(prompt)
  if (brand) {
    res.status(400).json({ message: `Không tạo được hình có “${brand}” vì đó là thương hiệu hoặc nhân vật có bản quyền. Hãy mô tả hình của riêng bạn.` })
    return
  }
  const warn = (message: string) => req.scope.resolve("logger").warn(`AI pictures: ${message}`)
  const secret = settings.bot_site_key ? secrets[BOT_SECRET] : undefined
  if (secret && !(await isPerson(secret, bot_token, warn))) {
    res.status(403).json({ message: "Chưa xác nhận được bạn không phải là máy. Hãy bấm Vẽ ảnh lần nữa, hoặc tải lại trang." })
    return
  }
  const count = settings.per_request
  const claimed = await pictureJobs(req.scope).claim(
    { request_key, visitor, address: addressMark(clientKey(req)), prompt, provider: ready.provider.id, quality: ready.quality.id, count },
    {
      shopDaily: settings.shop_daily, customerDaily: settings.customer_daily, addressDaily: networkDaily(settings),
      addressHourly: ADDRESS_HOURLY, atOnce: AT_ONCE, dayStart: dayStart(),
    }
  )
  if ("refusal" in claimed) {
    res.status(429).json({ message: REFUSAL_MESSAGE[claimed.refusal] })
    return
  }
  if (claimed.fresh) void drawPictures(req.scope, claimed.job, ready, { prompt: printPrompt({ prompt, cloth }), count })
  res.status(202).json({ job: viewJob(claimed.job) })
}
