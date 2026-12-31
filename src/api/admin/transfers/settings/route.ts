import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { bankAdvice } from "../../../../lib/transfer/banks"
import { ledger, shopSettings, type Scope } from "../../../../lib/transfer/deps"
import { SYNC_STATE } from "../../../../lib/transfer/reconcile"
import { linkRegions } from "../../../../lib/transfer/regions"
import { missingForTransfers, offeredMethods, PAYMENT_SETTINGS, readSettings } from "../../../../lib/transfer/settings"
import { webhookAddress } from "../../../../lib/transfer/self-test"
import { firstMessage } from "../../print-board/validators"
import { refuseSettings, settingsSchema } from "../validators"

async function describe(scope: Scope, address: string) {
  const store = shopSettings(scope)
  const [saved, sync, [last]] = await Promise.all([
    store.describe(PAYMENT_SETTINGS),
    store.describe(SYNC_STATE),
    ledger(scope).listBankTransactions({ webhook_id: { $ne: null } }, { take: 1, order: { created_at: "DESC" } }),
  ])
  const settings = readSettings(saved?.value)
  const hasKey = Boolean(saved?.secrets.webhook_key)
  return {
    settings,
    /** How each stored key ends, never the key itself */
    keys: { webhook_key: saved?.secrets.webhook_key ?? null, api_token: saved?.secrets.api_token ?? null },
    locked: saved?.locked ?? false,
    missing: missingForTransfers(settings, hasKey),
    offered: offeredMethods(settings, hasKey),
    advice: bankAdvice(settings.bank, settings.virtual_account, settings.memo_words),
    webhook_url: address,
    last_webhook_at: last ? new Date(last.created_at).toISOString() : null,
    sync: sync?.value ?? null,
  }
}

export type PaymentSettingsView = Awaited<ReturnType<typeof describe>>

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(await describe(req.scope, webhookAddress(req)))
}

export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = settingsSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  const { webhook_key, api_token, ...settings } = body.data
  const store = shopSettings(req.scope)
  const saved = await store.describe(PAYMENT_SETTINGS)
  const hasKey = webhook_key === undefined ? Boolean(saved?.secrets.webhook_key) : webhook_key !== null
  const refusal = refuseSettings(settings, hasKey)
  if (refusal) {
    res.status(400).json({ message: refusal })
    return
  }
  await store.save(PAYMENT_SETTINGS, { ...settings }, { webhook_key, api_token })
  if (settings.deposit || settings.full) await linkRegions(req.scope)
  res.json(await describe(req.scope, webhookAddress(req)))
}
