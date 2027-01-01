import { z } from "zod"

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
const PATIENCE_MS = 8_000
const answerSchema = z.object({ success: z.boolean(), "error-codes": z.array(z.string()).default([]) })

/** Name of the secret in the settings, next to the keys of the image services */
export const BOT_SECRET = "turnstile_secret"
/** The shop's secret is wrong or Cloudflare is in trouble, which says nothing about the visitor */
const NO_VERDICT = ["missing-input-secret", "invalid-input-secret", "internal-error"]

/**
 * Asks Cloudflare whether a token came from a person's browser. When it cannot say, the visitor may go on: the
 * daily limits still hold, and a broken check must not take the tool away from everyone.
 */
export async function isPerson(secret: string, token: string | undefined, warn: (message: string) => void): Promise<boolean> {
  if (!token) return false
  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(PATIENCE_MS),
    })
    const answer = answerSchema.parse(await res.json())
    if (answer.success) return true
    const codes = answer["error-codes"]
    const cannotSay = codes.some((c) => NO_VERDICT.includes(c))
    // The refused ones too: a secret that belongs to another site key refuses everybody
    warn(`the bot check ${cannotSay ? "is not working" : "refused a visitor"}: ${codes.join(", ") || "no reason given"}`)
    return cannotSay
  } catch (e) {
    warn(`the bot check is not working: ${e instanceof Error ? e.message : String(e)}`)
    return true
  }
}
