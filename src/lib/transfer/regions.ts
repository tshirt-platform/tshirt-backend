import { Modules } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { TRANSFER_PROVIDER_IDS } from "./plans"

/**
 * Lets every region that sells in dong use the transfer providers. Offering them is decided in the payment
 * settings, not here. Called wherever a region could lack them, so nobody has to run a script.
 */
export async function linkRegions(container: MedusaContainer): Promise<number> {
  const { data } = await container.resolve("query").graph({
    entity: "region", fields: ["id", "currency_code", "payment_providers.id"],
  })
  const missing = data
    .filter((r) => r.currency_code === "vnd")
    .flatMap((r) => {
      const linked = new Set((r.payment_providers ?? []).map((p) => p?.id))
      return TRANSFER_PROVIDER_IDS.filter((id) => !linked.has(id)).map((id) => ({
        [Modules.REGION]: { region_id: r.id }, [Modules.PAYMENT]: { payment_provider_id: id },
      }))
    })
  if (missing.length > 0) await container.resolve("link").create(missing)
  return missing.length
}
