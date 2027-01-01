import { InjectTransactionManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"
import { lockByName, type Shared } from "../../lib/advisory-lock"
import { hint, open, seal, SettingsLockedError } from "./crypto"
import ShopSetting from "./models/shop-setting"

export interface Setting {
  value: Record<string, unknown>
  /** Decrypted. For the server's own use: answer a browser with `describe` instead */
  secrets: Record<string, string>
  updatedAt: Date
}

export interface SettingForAdmin {
  value: Record<string, unknown>
  /** Name of each stored key and how it ends, such as "••••a1b2" */
  secrets: Record<string, string>
  /** The stored keys can no longer be decrypted and have to be entered again */
  locked: boolean
  updated_at: string
}

/** A text replaces a key, null removes it, and leaving it out keeps it */
export type SecretChanges = Record<string, string | null | undefined>

class ShopSettingsService extends MedusaService({ ShopSetting }) {
  /** Null when the shop has never saved this group. Throws SettingsLockedError when its keys cannot be decrypted */
  async read(name: string): Promise<Setting | null> {
    const [row] = await this.listShopSettings({ key: name }, { take: 1 })
    if (!row) return null
    return {
      value: row.value as Record<string, unknown>,
      secrets: row.secrets ? open(name, row.secrets) : {},
      updatedAt: new Date(row.updated_at),
    }
  }

  async describe(name: string): Promise<SettingForAdmin | null> {
    const [row] = await this.listShopSettings({ key: name }, { take: 1 })
    if (!row) return null
    const { secrets, locked } = this.openOrLocked(name, row.secrets)
    return {
      value: row.value as Record<string, unknown>,
      secrets: Object.fromEntries(Object.entries(secrets).map(([k, v]) => [k, hint(v)])),
      locked,
      updated_at: new Date(row.updated_at).toISOString(),
    }
  }

  async save(name: string, value: Record<string, unknown>, changes: SecretChanges = {}): Promise<void> {
    const [row] = await this.listShopSettings({ key: name }, { take: 1 })
    // Keys that cannot be read any more are lost either way: saving starts again from the new ones
    const secrets = { ...this.openOrLocked(name, row?.secrets ?? null).secrets }
    for (const [key, change] of Object.entries(changes)) {
      if (change === null) delete secrets[key]
      else if (change !== undefined) secrets[key] = change
    }
    const data = { value, secrets: Object.keys(secrets).length > 0 ? seal(name, secrets) : null }
    if (row) await this.updateShopSettings({ id: row.id, ...data })
    else await this.createShopSettings({ key: name, ...data })
  }

  /**
   * Replaces a group's value with what `next` makes of the one stored at that very moment: nobody else can save the
   * same group in between. `version` changes with every save and is null for a group never saved. Keys stay as they are
   */
  @InjectTransactionManager()
  async change(
    name: string,
    next: (value: Record<string, unknown> | null, version: string | null) => Record<string, unknown>,
    @MedusaContext() shared: Shared = {}
  ): Promise<void> {
    await lockByName(shared, `shop-settings/${name}`)
    const [row] = await this.listShopSettings({ key: name }, { take: 1 }, shared)
    const value = next(row ? (row.value as Record<string, unknown>) : null, row ? new Date(row.updated_at).toISOString() : null)
    // By hand, because updateShopSettings merges: a key that is no longer in the value would stay
    if (row) await shared.transactionManager?.execute("update shop_setting set value = ?::jsonb, updated_at = clock_timestamp() where id = ?", [JSON.stringify(value), row.id])
    else await this.createShopSettings({ key: name, value, secrets: null }, shared)
  }

  private openOrLocked(name: string, sealed: string | null): { secrets: Record<string, string>; locked: boolean } {
    if (!sealed) return { secrets: {}, locked: false }
    try {
      return { secrets: open(name, sealed), locked: false }
    } catch (e) {
      if (e instanceof SettingsLockedError) return { secrets: {}, locked: true }
      throw e
    }
  }
}

export default ShopSettingsService
