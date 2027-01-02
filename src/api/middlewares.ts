import {
  authenticate, defineMiddlewares, errorHandler,
  type MedusaNextFunction, type MedusaRequest, type MedusaResponse,
} from "@medusajs/framework/http"
import { refusePromoCodes } from "../lib/discounts/one-door"
import { pricedChange, pricedPreview } from "../lib/discounts/order-change-door"
import { valuesOf } from "../lib/refusal"

const adminAuth = authenticate("user", ["session", "bearer"])

const medusaAnswer = errorHandler()

/** Medusa's own answer, which drops the values a refusal from a workflow carries for the store's text */
function answerWithValues(error: unknown, req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction): void {
  const values = valuesOf(error)
  if (values) {
    const json = res.json.bind(res)
    res.json = (body: object) => json({ ...body, values })
  }
  medusaAnswer(error, req, res, next)
}

export default defineMiddlewares({
  errorHandler: answerWithValues,
  routes: [
    {
      matcher: "/admin/print-orders*",
      middlewares: [adminAuth],
    },
    {
      matcher: "/admin/print-board*",
      middlewares: [adminAuth],
    },
    {
      matcher: "/admin/mockups*",
      middlewares: [adminAuth],
    },
    { matcher: "/admin/storage-settings*", middlewares: [adminAuth] },
    { matcher: "/admin/private-files*", middlewares: [adminAuth] },
    { matcher: "/admin/design-templates*", middlewares: [adminAuth] },
    // A template's picture is sent as raw bytes
    { matcher: "/admin/design-templates/files", method: ["POST"], bodyParser: false },
    // Uploads are streamed to the render service, so the body must stay unparsed
    { matcher: "/admin/mockups", method: ["POST"], bodyParser: false },
    // Every outline drawn so far is sent again; at the render service's limits that is about 400 KB
    { matcher: "/admin/mockups/:id/hints", method: ["PUT"], bodyParser: { sizeLimit: "1mb" } },
    // Design files are raw bytes (PNG, JPEG or scene JSON) that the route reads and checks itself
    { matcher: "/store/designs/:designId/:side/:kind", method: ["PUT"], bodyParser: false },
    { matcher: "/admin/transfers*", middlewares: [adminAuth] },
    { matcher: "/admin/ai-pictures*", middlewares: [adminAuth] },
    { matcher: "/admin/site*", middlewares: [adminAuth] },
    { matcher: "/admin/content-pages*", middlewares: [adminAuth] },
    // A picture is sent as raw bytes
    { matcher: "/admin/site/files", method: ["POST"], bodyParser: false },
    // A long page, or a home page with many sections, passes the usual 100 KB
    { matcher: "/admin/site/:group", method: ["PUT"], bodyParser: { sizeLimit: "2mb" } },
    { matcher: "/admin/content-pages", method: ["POST"], bodyParser: { sizeLimit: "1mb" } },
    { matcher: "/admin/content-pages/:id", method: ["POST"], bodyParser: { sizeLimit: "1mb" } },
    { matcher: "/admin/quantity-discounts*", middlewares: [adminAuth] },
    { matcher: "/admin/promotion-minimums*", middlewares: [adminAuth] },
    { matcher: "/store/carts*", method: ["POST", "DELETE"], middlewares: [refusePromoCodes] },
    // A group is sent whole: fifty people with two sides each pass the usual 100 KB
    { matcher: "/store/carts/:id/groups/:groupId", method: ["PUT"], bodyParser: { sizeLimit: "2mb" } },
    // Medusa forgets the discounts of an order that is changed: see lib/discounts/reprice.ts
    { matcher: "/admin/order-edits/*", method: ["POST", "DELETE"], middlewares: [adminAuth, pricedChange("order-edits")] },
    { matcher: "/admin/claims/*", method: ["POST", "DELETE"], middlewares: [adminAuth, pricedChange("claims")] },
    { matcher: "/admin/exchanges/*", method: ["POST", "DELETE"], middlewares: [adminAuth, pricedChange("exchanges")] },
    { matcher: "/admin/order-changes/*", method: ["POST"], middlewares: [adminAuth, pricedChange("order-changes")] },
    { matcher: "/admin/orders/:id/preview", method: ["GET"], middlewares: [adminAuth, pricedPreview] },
    { matcher: "/admin/emails*", middlewares: [adminAuth] },
    // Signed over its raw bytes, which the route reads itself
    { matcher: "/webhooks/sepay", method: ["POST"], bodyParser: false },
  ],
})
