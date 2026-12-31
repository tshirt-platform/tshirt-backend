import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  KINDS,
  StorageNotConfiguredError,
  checkDesignFile,
  designKey,
  getDesignStorage,
  parseDesignFileRef,
  readDesignFile,
} from "../../../../../../lib/design-storage"
import { clientKey, createRateLimiter } from "../../../../../../lib/rate-limit"

// A save uploads up to six files (png, scene and preview for two sides)
const uploadLimiter = createRateLimiter(60, 10 * 60 * 1000)

// Generous: opening a cart full of designs reads two files for each side
const readLimiter = createRateLimiter(600, 10 * 60 * 1000)

/** Collects the request body, giving up as soon as it passes the limit instead of buffering it all */
async function readBody(req: MedusaRequest, maxBytes: number): Promise<Buffer | null> {
  const declared = Number(req.headers["content-length"] ?? 0)
  if (declared > maxBytes) return null

  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as unknown as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > maxBytes) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

/**
 * The storefront saves a design here; this service is the only thing that holds
 * bucket credentials. Files are named by the server from validated parts.
 */
export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const verdict = uploadLimiter.hit(clientKey(req))
  if (!verdict.allowed) {
    res.setHeader("Retry-After", String(verdict.retryAfterSeconds))
    res.status(429).json({ message: "Too many uploads, try again later" })
    return
  }

  const ref = parseDesignFileRef(req.params)
  if (!ref) {
    res.status(400).json({ message: "Invalid design file" })
    return
  }

  const { contentType, maxBytes } = KINDS[ref.kind]
  const body = await readBody(req, maxBytes)
  if (!body) {
    res.status(413).json({ message: "File too large" })
    return
  }

  const problem = checkDesignFile(ref.kind, body)
  if (problem) {
    res.status(400).json({ message: problem })
    return
  }

  try {
    const url = await (await getDesignStorage()).put(designKey(ref), body, contentType)
    res.status(201).json({ url })
  } catch (e) {
    console.error("[design-storage] upload failed:", e)
    if (e instanceof StorageNotConfiguredError) {
      // The store shows this to the customer, who can only pass it on
      res.status(503).json({ message: "cửa hàng chưa cài nơi lưu file, hãy báo cho cửa hàng" })
      return
    }
    res.status(502).json({ message: "Could not store the file" })
  }
}

/**
 * The editor scene and the print file come back through here rather than from the bucket,
 * so the bucket needs no CORS rules. Knowing the design's random id is what gives access.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const verdict = readLimiter.hit(clientKey(req))
  if (!verdict.allowed) {
    res.setHeader("Retry-After", String(verdict.retryAfterSeconds))
    res.status(429).json({ message: "Too many requests, try again later" })
    return
  }

  const ref = parseDesignFileRef(req.params)
  if (!ref || (ref.kind !== "json" && ref.kind !== "png")) {
    res.status(404).json({ message: "Not found" })
    return
  }

  try {
    const bytes = await readDesignFile(designKey(ref))
    if (!bytes) {
      res.status(404).json({ message: "Not found" })
      return
    }
    res.setHeader("Content-Type", KINDS[ref.kind].contentType)
    res.status(200).send(bytes)
  } catch (e) {
    console.error("[design-storage] read failed:", e)
    res.status(502).json({ message: "Could not read the file" })
  }
}
