import { ORDER_EMAIL_MODULE } from "../../modules/order-email"
import type OrderEmailService from "../../modules/order-email/service"
import { shopSettings, type Scope } from "../transfer/deps"
import { EMAIL_SETTINGS, PASSWORD, readSettings, readSince, type EmailSettings, type Since } from "./settings"

export type { Scope }
export const emailLog = (scope: Scope): OrderEmailService => scope.resolve(ORDER_EMAIL_MODULE)

export interface LoadedEmails {
  settings: EmailSettings
  since: Since
  /** Empty when there is none, or when it can no longer be decrypted */
  password: string
  /** How the stored password ends */
  hint: string | null
  locked: boolean
}

export async function loadEmails(scope: Scope): Promise<LoadedEmails> {
  const store = shopSettings(scope)
  const saved = await store.describe(EMAIL_SETTINGS)
  const password = saved && !saved.locked && saved.secrets[PASSWORD] ? ((await store.read(EMAIL_SETTINGS))?.secrets[PASSWORD] ?? "") : ""
  return {
    settings: readSettings(saved?.value), since: readSince(saved?.value), password,
    hint: saved?.secrets[PASSWORD] ?? null, locked: saved?.locked ?? false,
  }
}
