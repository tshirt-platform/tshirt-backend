import type { MedusaContainer } from "@medusajs/framework/types"
import { runCleanup } from "../lib/design-cleanup/run"

/** Files of designs that were never ordered. Does nothing until an admin switches it on */
export default async function clearOldDesigns(container: MedusaContainer): Promise<void> {
  const logger = container.resolve("logger")
  try {
    const done = await runCleanup(container)
    if (done) logger.info(`Removed ${done.files} files of ${done.designs} designs nobody needs (${done.bytes} bytes)`)
  } catch (e) {
    logger.error(`Clean-up of designs failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

/** 03:41 in Vietnam on a server that runs on UTC */
export const config = { name: "clear-old-designs", schedule: "41 20 * * *" }
