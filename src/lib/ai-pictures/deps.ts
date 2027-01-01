import { createHmac } from "node:crypto"
import { AI_PICTURE_MODULE } from "../../modules/ai-picture"
import type AiPictureService from "../../modules/ai-picture/service"
import { deriveKey, SettingsLockedError } from "../../modules/shop-settings/crypto"
import { shopSettings, type Scope } from "../transfer/deps"
import { networkOf } from "./network"
import { AI_PICTURE_SETTINGS, readSettings, readyOf, type AiPictureSettings, type Ready } from "./settings"

export type { Scope }

export const pictureJobs = (scope: Scope): AiPictureService => scope.resolve(AI_PICTURE_MODULE)

export interface LoadedSettings {
  settings: AiPictureSettings
  secrets: Record<string, string>
  ready: Ready | null
}

/** A key that cannot be decrypted counts as not set, which takes the tool away from customers */
export async function loadSettings(scope: Scope): Promise<LoadedSettings> {
  const store = shopSettings(scope)
  try {
    const saved = await store.read(AI_PICTURE_SETTINGS)
    const settings = readSettings(saved?.value)
    const secrets = saved?.secrets ?? {}
    return { settings, secrets, ready: readyOf(settings, secrets) }
  } catch (e) {
    if (!(e instanceof SettingsLockedError)) throw e
    scope.resolve("logger").error(`AI pictures: ${e.message}`)
    return { settings: readSettings((await store.describe(AI_PICTURE_SETTINGS))?.value), secrets: {}, ready: null }
  }
}

/** Enough to count requests from one address by, without keeping the address */
export const addressMark = (address: string): string =>
  createHmac("sha256", deriveKey("tshirt-platform/ai-picture-address")).update(networkOf(address)).digest("base64url").slice(0, 22)
