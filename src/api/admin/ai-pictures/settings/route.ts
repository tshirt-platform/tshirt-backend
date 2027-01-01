import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BOT_SECRET } from "../../../../lib/ai-pictures/bot-check"
import { pictureJobs, type Scope } from "../../../../lib/ai-pictures/deps"
import { ADMIN_MESSAGE, isFailure } from "../../../../lib/ai-pictures/messages"
import { providerOf, providers } from "../../../../lib/ai-pictures/providers"
import type { Failure } from "../../../../lib/ai-pictures/provider"
import { AI_PICTURE_SETTINGS, dayStart, monthStart, networkDaily, readSettings, secretName } from "../../../../lib/ai-pictures/settings"
import { shopSettings } from "../../../../lib/transfer/deps"
import type { Usage } from "../../../../modules/ai-picture/service"
import { firstMessage } from "../../print-board/validators"
import { settingsSchema } from "../validators"

/** Faults that stay until the shop does something about them */
const FOR_THE_SHOP: Failure[] = ["bad_key", "no_credit", "storage"]

const usdOf = ({ provider, quality }: Usage) => providerOf(provider)?.qualities.find((q) => q.id === quality)?.usd ?? 0
const sum = (usage: Usage[]) => ({
  pictures: usage.reduce((n, u) => n + u.pictures, 0),
  usd: usage.reduce((n, u) => n + u.pictures * usdOf(u), 0),
})

async function describe(scope: Scope) {
  const jobs = pictureJobs(scope)
  const [saved, today, month, [last]] = await Promise.all([
    shopSettings(scope).describe(AI_PICTURE_SETTINGS),
    jobs.usageSince(dayStart()),
    jobs.usageSince(monthStart()),
    jobs.listAiPictureJobs({ status: ["done", "failed"] }, { take: 1, order: { created_at: "DESC" } }),
  ])
  const failure = last?.failure ?? null
  return {
    settings: readSettings(saved?.value),
    providers: providers().map(({ id, label, keyUrl, qualities }) => ({
      id, label, key_url: keyUrl, qualities,
      /** How the stored key ends, never the key itself */
      key: saved?.secrets[secretName(id)] ?? null,
    })),
    /** How the stored secret of the bot check ends */
    bot_secret: saved?.secrets[BOT_SECRET] ?? null,
    network_daily: networkDaily(readSettings(saved?.value)),
    locked: saved?.locked ?? false,
    today: sum(today),
    month: sum(month),
    /** Set while the newest request failed on something only the shop can repair */
    problem: isFailure(failure) && FOR_THE_SHOP.includes(failure) ? ADMIN_MESSAGE[failure] : null,
  }
}

export type AiPictureSettingsView = Awaited<ReturnType<typeof describe>>

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(await describe(req.scope))
}

export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = settingsSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const { key, bot_secret, ...settings } = body.data
  const store = shopSettings(req.scope)
  const name = secretName(settings.provider)
  const saved = await store.describe(AI_PICTURE_SETTINGS)
  const hasKey = key === undefined ? Boolean(saved?.secrets[name]) && !saved?.locked : key !== null
  if (settings.enabled && !hasKey) {
    res.status(400).json({ message: "Muốn bật thì cần dán khoá API của dịch vụ trước." })
    return
  }
  const hasSecret = bot_secret === undefined ? Boolean(saved?.secrets[BOT_SECRET]) && !saved?.locked : bot_secret !== null
  if (settings.bot_site_key && !hasSecret) {
    res.status(400).json({ message: "Chặn bot cần cả Site key và Secret key của Cloudflare Turnstile." })
    return
  }
  await store.save(AI_PICTURE_SETTINGS, { ...settings }, { [name]: key, [BOT_SECRET]: bot_secret })
  res.json(await describe(req.scope))
}
