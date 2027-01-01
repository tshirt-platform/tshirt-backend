import type { MedusaContainer } from "@medusajs/framework/types"
import { clearOldPictures } from "../lib/ai-pictures/clear"

export default async function clearAiPictures(container: MedusaContainer): Promise<void> {
  const logger = container.resolve("logger")
  const cleared = await clearOldPictures(container, (message) => logger.warn(message))
  if (cleared > 0) logger.info(`Cleared ${cleared} AI picture requests older than a week`)
}

export const config = { name: "clear-ai-pictures", schedule: "43 20 * * *" }
