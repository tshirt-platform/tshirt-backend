import { Readable } from "node:stream"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

const MOCKUP_ID = /^[a-f0-9]{12}$/
const MAX_UPLOAD_BYTES = 30 * 1024 * 1024
const TIMEOUT_MS = 120_000

export function isValidMockupId(id: unknown): id is string {
  return typeof id === "string" && MOCKUP_ID.test(id)
}

function renderBaseUrl(): string {
  return (process.env.RENDER_SERVICE_URL || "http://localhost:8001").replace(/\/+$/, "")
}

/** The upload as it comes in, cut off at the limit whatever length was declared */
async function* limited(req: AsyncIterable<Buffer>, onExceeded: () => void): AsyncGenerator<Buffer> {
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > MAX_UPLOAD_BYTES) {
      onExceeded()
      throw new Error("Upload over the limit")
    }
    yield chunk
  }
}

type Body = "none" | "json" | "raw"
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE"

/**
 * Passes an admin request on to the render service, which is internal and has no user
 * accounts of its own. Uploads stream straight through instead of being buffered here.
 */
export async function forward(
  req: MedusaRequest,
  res: MedusaResponse,
  path: string,
  method: Method,
  body: Body = "none"
): Promise<void> {
  const headers: Record<string, string> = {}
  if (process.env.RENDER_API_KEY) headers["X-Api-Key"] = process.env.RENDER_API_KEY

  const init: RequestInit & { duplex?: "half" } = { method, headers, signal: AbortSignal.timeout(TIMEOUT_MS) }
  let tooLarge = false

  if (body === "raw") {
    const length = Number(req.headers["content-length"] ?? 0)
    if (length > MAX_UPLOAD_BYTES) {
      res.status(413).json({ message: "File too large" })
      return
    }
    const type = req.headers["content-type"]
    if (typeof type !== "string" || !type.startsWith("multipart/form-data")) {
      res.status(400).json({ message: "Expected a multipart/form-data upload" })
      return
    }
    headers["Content-Type"] = type
    if (length) headers["Content-Length"] = String(length)
    init.body = Readable.toWeb(
      Readable.from(limited(req as unknown as AsyncIterable<Buffer>, () => (tooLarge = true)))
    ) as unknown as BodyInit
    init.duplex = "half"
  } else if (body === "json") {
    headers["Content-Type"] = "application/json"
    init.body = JSON.stringify(req.body ?? {})
  }

  try {
    const upstream = await fetch(`${renderBaseUrl()}${path}`, init)
    // Read first: a picture that breaks off must not leave with headers that cache it for a year
    const content = Buffer.from(await upstream.arrayBuffer())
    const type = upstream.headers.get("content-type")
    if (type) res.setHeader("Content-Type", type)
    // Pictures are asked for with the mockup's version, which goes up with every change
    if (upstream.ok && type?.startsWith("image/") && /[?&]v=\d+/.test(path)) {
      res.setHeader("Cache-Control", "private, max-age=31536000, immutable")
    }
    res.status(upstream.status).send(content)
  } catch {
    if (tooLarge) {
      res.status(413).json({ message: "File too large" })
      return
    }
    res.status(502).json({ message: "Preview service unreachable" })
  }
}

/** Runs the forward for a route with a mockup id in the path */
export function mockupRoute(
  suffix: string,
  method: Method,
  body: Body = "none"
) {
  return async (req: MedusaRequest, res: MedusaResponse) => {
    const { id } = req.params
    if (!isValidMockupId(id)) {
      res.status(404).json({ message: "Mockup not found" })
      return
    }
    // The query string goes along (?hex=..&width=..); the service validates it
    const url = req.url ?? ""
    const query = url.includes("?") ? url.slice(url.indexOf("?")) : ""
    await forward(req, res, `/mockups/${id}${suffix}${query}`, method, body)
  }
}
