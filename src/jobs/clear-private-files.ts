import type { MedusaContainer } from "@medusajs/framework/types"
import { sweepPrivateFiles } from "../lib/private-files/files"

/** Order and customer exports are personal data: they are downloaded once and then only a risk */
export default async function clearPrivateFiles(container: MedusaContainer): Promise<void> {
  const logger = container.resolve("logger")
  const removed = await sweepPrivateFiles((message) => logger.warn(message))
  if (removed > 0) logger.info(`Removed ${removed} exports and import files older than a day`)
}

export const config = { name: "clear-private-files", schedule: "17 * * * *" }
