import type { MedusaContainer } from "@medusajs/framework/types"
import { sweepUses } from "../lib/discounts/give-back"

/** Gives back the uses of codes on cancelled orders whose event was lost, for instance in a restart */
export default async function giveBackCodes(container: MedusaContainer): Promise<void> {
  try {
    await sweepUses(container)
  } catch (e) {
    container.resolve("logger").error(`Giving back codes failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

export const config = { name: "give-back-codes", schedule: "*/10 * * * *" }
