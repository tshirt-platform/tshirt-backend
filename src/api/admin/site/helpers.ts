import type { MedusaResponse } from "@medusajs/framework/http"
import { OutdatedError } from "../../../lib/outdated"

/** Someone else's save in between is something a person can act on; anything else is for Medusa's own error answer */
export function answerOutdated(res: MedusaResponse, e: unknown): void {
  if (!(e instanceof OutdatedError)) throw e
  res.status(409).json({ message: e.message })
}
