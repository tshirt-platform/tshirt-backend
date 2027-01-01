import { z } from "zod"
import { PictureError, type PictureProvider } from "./provider"

const API = "https://api.openai.com/v1"
const MODEL = "gpt-image-2.6-flare"

const answerSchema = z.object({ data: z.array(z.object({ b64_json: z.string().min(1) })) })
const errorSchema = z.object({
  error: z.object({
    message: z.string().catch(""),
    type: z.string().nullish().catch(null),
    code: z.string().nullish().catch(null),
    moderation_details: z.object({ moderation_stage: z.string() }).nullish().catch(null),
  }),
})
type ApiError = z.infer<typeof errorSchema>["error"]

/** Most of these come as 429, like too many requests, but waiting does not help */
const NO_CREDIT = [
  "insufficient_quota", "credit_balance_exhausted", "billing_not_active", "organization_spend_limit_exceeded",
  "project_spend_limit_exceeded", "api_key_spend_limit_exceeded", "organization_usage_limit_exceeded",
  "billing_hard_limit_reached",
]

/** What an answer other than 200 means for the shop. Nothing was drawn, except where that is left open */
function failureOf(status: number, error: ApiError): PictureError {
  const { type, code } = error
  const said = `${status} ${code ?? type ?? ""}: ${error.message}`.slice(0, 300)
  if (code === "moderation_blocked") {
    // Their pages do not say whether a picture that was drawn and then withheld is charged
    return new PictureError("refused", said, error.moderation_details?.moderation_stage === "input" ? 0 : undefined)
  }
  if ([code, type].some((v) => v && NO_CREDIT.includes(v))) return new PictureError("no_credit", said, 0)
  if (status === 429) return new PictureError("busy", said, 0)
  if (status === 401 || status === 403 || code === "model_not_found") return new PictureError("bad_key", said, 0)
  if (status === 503) return new PictureError("busy", said)
  return new PictureError("failed", said, status < 500 ? 0 : undefined)
}

async function call(path: string, key: string, signal: AbortSignal, body?: unknown): Promise<unknown> {
  try {
    const res = await fetch(`${API}${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    })
    if (res.ok) return await res.json()
    const parsed = errorSchema.safeParse(await res.json().catch(() => null))
    throw failureOf(res.status, parsed.success ? parsed.data.error : { message: "no reason given" })
  } catch (e) {
    if (e instanceof PictureError) throw e
    // Whether a request that broke off was drawn and charged is not known
    throw new PictureError(signal.aborted ? "timeout" : "failed", e instanceof Error ? e.message : String(e))
  }
}

/**
 * GPT Image through the Images API. Only the small size: a customer never gets more than that, and tshirt-render
 * draws the chosen picture again at print size once it is ordered. Prices are for 1024 x 1024 and a description
 * of some 150 tokens, as charged on 1 January 2027.
 */
export const openAi: PictureProvider = {
  id: "openai",
  label: "OpenAI (GPT Image)",
  keyUrl: "https://platform.openai.com/api-keys",
  qualities: [
    { id: "low", label: "Tiết kiệm", usd: 0.0255, pixels: 1024 },
    { id: "medium", label: "Kỹ hơn", usd: 0.0443, pixels: 1024 },
    { id: "high", label: "Kỹ nhất", usd: 0.0535, pixels: 1024 },
  ],

  async draw(key, { prompt, count, quality, customer, signal }) {
    const answer = answerSchema.safeParse(await call("/images/generations", key, signal, {
      model: MODEL,
      prompt,
      n: count,
      // Never from what the customer typed: these decide the price
      size: `${quality.pixels}x${quality.pixels}`,
      quality: quality.id,
      background: "transparent",
      output_format: "png",
      safety_identifier: customer,
    }))
    if (!answer.success) throw new PictureError("failed", "an answer without pictures")
    const pictures = answer.data.data.map((d) => Buffer.from(d.b64_json, "base64"))
    return { pictures, charged: pictures.length }
  },

  async check(key, signal) {
    await call(`/models/${MODEL}`, key, signal)
  },
}
