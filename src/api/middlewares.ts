import { defineMiddlewares, authenticate } from "@medusajs/framework/http"

const adminAuth = authenticate("user", ["session", "bearer"])

export default defineMiddlewares({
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
    // Uploads are streamed to the render service, so the body must stay unparsed
    { matcher: "/admin/mockups", method: ["POST"], bodyParser: false },
    // Every outline drawn so far is sent again; at the render service's limits that is about 400 KB
    { matcher: "/admin/mockups/:id/hints", method: ["PUT"], bodyParser: { sizeLimit: "1mb" } },
    // Design files are raw bytes (PNG, JPEG or scene JSON) that the route reads and checks itself
    { matcher: "/store/designs/:designId/:side/:kind", method: ["PUT"], bodyParser: false },
    { matcher: "/admin/transfers*", middlewares: [adminAuth] },
    // Signed over its raw bytes, which the route reads itself
    { matcher: "/webhooks/sepay", method: ["POST"], bodyParser: false },
  ],
})
