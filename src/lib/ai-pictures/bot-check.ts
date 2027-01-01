import { z } from "zod"

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
const PATIENCE_MS = 8_000
const answerSchema = z.object({ success: z.boolean(), "error-codes": z.array(z.string()).default([]) })

/** Name of the secret in the settings, next to the keys of the image services */
export const BOT_SECRET = "turnstile_secret"
/** These say that the shop's secret is wrong, not that the visitor is a bot */
const OUR_FAULT = ["missing-input-secret", "invalid-input-secret"]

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
    const fault = answer["error-codes"].find((c) => OUR_FAULT.includes(c))
    if (fault) warn(`the bot check is not working: ${fault}`)
    return answer.success || fault !== undefined
  } catch (e) {
    warn(`the bot check is not working: ${e instanceof Error ? e.message : String(e)}`)
    return true
  }
}
