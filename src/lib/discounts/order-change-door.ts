import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { refusedError } from "../refusal"
import type { Scope } from "./cart"
import { repriceChange } from "./reprice"

const ENTITY = { claims: "order_claim", exchanges: "order_exchange", "order-changes": "order_change" } as const

/** Order edits are addressed by the order; the others by an id of their own */
async function orderOf(scope: Scope, kind: string, id: string): Promise<string | null> {
  if (!(kind in ENTITY)) return id
  const { data } = await scope.resolve("query").graph({
    entity: ENTITY[kind as keyof typeof ENTITY], fields: ["id", "order_id"], filters: { id },
  })
  return (data[0] as { order_id?: string } | undefined)?.order_id ?? null
}

/** One at a time per order: the admin page sends several requests at once. Medusa's own steps hold the key `orderId` */
const reprice = (scope: Scope, orderId: string) =>
  scope.resolve(Modules.LOCKING).execute([`reprice:${orderId}`], () => repriceChange(scope, orderId), { timeout: 10 })

async function repriceOrThrow(scope: Scope, orderId: string): Promise<boolean> {
  const result = await reprice(scope, orderId)
  if (typeof result === "object") throw refusedError(result.refused)
  return result
}

/** The answer of a step carries the preview the admin looks at, so it has to have the discounts too */
async function withDiscounts(scope: Scope, body: unknown, orderId: string): Promise<unknown> {
  const changed = await repriceOrThrow(scope, orderId)
  if (!changed || typeof body !== "object" || body === null || !("order_preview" in body)) return body
  return { ...body, order_preview: await scope.resolve(Modules.ORDER).previewOrderChange(orderId) }
}

type Kind = "order-edits" | keyof typeof ENTITY

/**
 * Around every step of an order edit, a claim and an exchange. Medusa keeps the discounts of the order as they
 * were (it only looks at them with `carry_over_promotions`, and then refuses many codes), so they are worked out
 * here: after each step, and once more before a change is confirmed.
 */
export const pricedChange = (kind: Kind) => async (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction): Promise<void> => {
  const [, id, step] = new RegExp(`/${kind}/([^/]+)(?:/([^/]+))?`).exec(req.originalUrl.split("?")[0]) ?? []
  if (!id) return next()
  try {
    const orderId = await orderOf(req.scope, kind, id)
    if (!orderId) return next()
    // What is called off is called off, also when it cannot be priced: DELETE .../:id, DELETE .../:id/request, POST .../:id/cancel
    const calledOff = step === "cancel" || (req.method === "DELETE" && (!step || step === "request"))
    if (!calledOff && (step === "confirm" || step === "request")) await repriceOrThrow(req.scope, orderId)
    else {
      const json = res.json.bind(res)
      res.json = (body: unknown) => {
        // A refusal goes out by itself
        res.json = json
        if (res.statusCode >= 400) return json(body)
        withDiscounts(req.scope, body, orderId).then(json, (error) => (calledOff ? json(body) : next(error)))
        return res
      }
    }
    next()
  } catch (error) {
    next(error)
  }
}

/** The preview page also opens changes that were begun before this existed. What cannot be priced is refused at the steps */
export async function pricedPreview(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction): Promise<void> {
  const orderId = /\/orders\/([^/]+)\/preview/.exec(req.originalUrl)?.[1]
  try {
    if (orderId) await reprice(req.scope, orderId)
    next()
  } catch (error) {
    next(error)
  }
}
