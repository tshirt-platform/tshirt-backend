import type { MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import type { Verdict } from "./rate-limit"

/**
 * What a customer is told when something cannot be done. The store shows its own, editable text for a `code` it
 * knows and the message for any other, so a code never changes its meaning. `values` fill the placeholders.
 */
export interface Refused {
  code: string
  message: string
  values?: Record<string, string | number>
}

export const refuse = (res: MedusaResponse, status: number, refused: Refused): void => {
  res.status(status).json(refused)
}

/** Sends the refusal and answers true when a visitor asked too often */
export function askedTooOften(res: MedusaResponse, verdict: Verdict, refused: Refused): boolean {
  if (verdict.allowed) return false
  res.setHeader("Retry-After", String(verdict.retryAfterSeconds))
  refuse(res, 429, refused)
  return true
}

export const TOO_MANY: Refused = { code: "too_many_tries", message: "Thử quá nhiều lần, vui lòng đợi ít phút rồi thử lại" }

/** For inside a workflow. Medusa passes on the code; `values` get through by the error handler in api/middlewares.ts */
export const refusedError = ({ code, message, values }: Refused): MedusaError =>
  Object.assign(new MedusaError(MedusaError.Types.NOT_ALLOWED, message, code), values && { values })

/** The values of an error thrown above, also after the workflow engine has made a plain object of it */
export function valuesOf(error: unknown): Refused["values"] | null {
  const values = typeof error === "object" && error !== null && "values" in error ? error.values : null
  if (typeof values !== "object" || values === null) return null
  const plain = Object.entries(values).filter((e): e is [string, string | number] => ["string", "number"].includes(typeof e[1]))
  return plain.length > 0 ? Object.fromEntries(plain) : null
}
