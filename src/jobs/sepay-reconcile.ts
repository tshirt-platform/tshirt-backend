import type { MedusaContainer } from "@medusajs/framework/types"
import { loadSettings } from "../lib/transfer/deps"
import { reconcile } from "../lib/transfer/reconcile"
import { linkRegions } from "../lib/transfer/regions"
import { settleAll } from "../lib/transfer/settle"

/** Picks up what an event, a webhook or a capture left undone. Fetching from SePay needs its API token */
export default async function sepayReconcile(container: MedusaContainer): Promise<void> {
  const logger = container.resolve("logger")
  try {
    await linkRegions(container)
    const { apiToken } = await loadSettings(container)
    if (apiToken) {
      const result = await reconcile(container)
      if (result.ok && result.added > 0) logger.info(`SePay reconciliation added ${result.added} missed transactions`)
    }
    await settleAll(container)
  } catch (e) {
    logger.error(`SePay job failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

export const config = { name: "sepay-reconcile", schedule: "*/15 * * * *" }
