import type { MedusaContainer } from "@medusajs/framework/types"
import { BANK_TRANSFER_MODULE } from "../../modules/bank-transfer"
import type BankTransferService from "../../modules/bank-transfer/service"
import { SHOP_SETTINGS_MODULE } from "../../modules/shop-settings"
import { SettingsLockedError } from "../../modules/shop-settings/crypto"
import type ShopSettingsService from "../../modules/shop-settings/service"
import { offeredMethods, PAYMENT_SETTINGS, readSettings, type PaymentSettings } from "./settings"
import type { PayMethod } from "./plans"

export type Scope = Pick<MedusaContainer, "resolve">

export const ledger = (scope: Scope): BankTransferService => scope.resolve(BANK_TRANSFER_MODULE)
export const shopSettings = (scope: Scope): ShopSettingsService => scope.resolve(SHOP_SETTINGS_MODULE)

export interface LoadedSettings {
  settings: PaymentSettings
  webhookKey?: string
  apiToken?: string
  offered: PayMethod[]
}

/** Keys that cannot be decrypted count as not set: transfers are then not offered and every webhook is refused */
export async function loadSettings(scope: Scope): Promise<LoadedSettings> {
  const store = shopSettings(scope)
  let value: Record<string, unknown> | undefined
  let secrets: Record<string, string> = {}
  try {
    const saved = await store.read(PAYMENT_SETTINGS)
    value = saved?.value
    secrets = saved?.secrets ?? {}
  } catch (e) {
    if (!(e instanceof SettingsLockedError)) throw e
    scope.resolve("logger").error(`Payment settings: ${e.message}`)
    value = (await store.describe(PAYMENT_SETTINGS))?.value
  }
  const settings = readSettings(value)
  const webhookKey = secrets.webhook_key || undefined
  return { settings, webhookKey, apiToken: secrets.api_token || undefined, offered: offeredMethods(settings, Boolean(webhookKey)) }
}
