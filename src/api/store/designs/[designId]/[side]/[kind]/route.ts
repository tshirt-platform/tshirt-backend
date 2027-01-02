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
import { askedTooOften, refuse } from "../../../../../../lib/refusal"
import { readBody } from "../../../../../../lib/read-body"

// A save uploads up to six files (png, scene and preview for two sides), and a group six for each of its people
const uploadLimiter = createRateLimiter(360, 10 * 60 * 1000)

// Generous: opening a cart full of designs reads two files for each side
const readLimiter = createRateLimiter(600, 10 * 60 * 1000)

/**
 * The storefront saves a design here; this service is the only thing that holds
 * bucket credentials. Files are named by the server from validated parts.
 */
export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  if (askedTooOften(res, uploadLimiter.hit(clientKey(req)), { code: "too_many_uploads", message: "Too many uploads, try again later" })) return

  const ref = parseDesignFileRef(req.params)
  if (!ref) {
    refuse(res, 400, { code: "upload_invalid", message: "Invalid design file" })
    return
  }

  const { contentType, maxBytes } = KINDS[ref.kind]
  const body = await readBody(req, maxBytes)
  if (!body) {
    refuse(res, 413, { code: "upload_too_large", message: "File too large" })
    return
  }

  const problem = checkDesignFile(ref.kind, body)
  if (problem) {
    refuse(res, 400, { code: "upload_bad_file", message: problem })
    return
  }

  try {
    const url = await (await getDesignStorage()).put(designKey(ref), body, contentType)
    res.status(201).json({ url })
  } catch (e) {
    console.error("[design-storage] upload failed:", e)
    if (e instanceof StorageNotConfiguredError) {
      // The store shows this to the customer, who can only pass it on
      refuse(res, 503, { code: "storage_missing", message: "cửa hàng chưa cài nơi lưu file, hãy báo cho cửa hàng" })
      return
    }
    refuse(res, 502, { code: "storage_failed", message: "Could not store the file" })
  }
}

/**
 * The editor scene and the print file come back through here rather than from the bucket,
 * so the bucket needs no CORS rules. Knowing the design's random id is what gives access.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  if (askedTooOften(res, readLimiter.hit(clientKey(req)), { code: "too_many_tries", message: "Too many requests, try again later" })) return

  const ref = parseDesignFileRef(req.params)
  if (!ref || (ref.kind !== "json" && ref.kind !== "png")) {
    refuse(res, 404, { code: "design_not_found", message: "Not found" })
    return
  }

  try {
    const bytes = await readDesignFile(designKey(ref))
    if (!bytes) {
      refuse(res, 404, { code: "design_not_found", message: "Not found" })
      return
    }
    res.setHeader("Content-Type", KINDS[ref.kind].contentType)
    res.status(200).send(bytes)
  } catch (e) {
    console.error("[design-storage] read failed:", e)
    refuse(res, 502, { code: "design_unread", message: "Could not read the file" })
  }
}
