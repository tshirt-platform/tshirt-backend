import type { MedusaRequest } from "@medusajs/framework/http"

/** Collects the request body, giving up as soon as it passes the limit instead of buffering it all */
export async function readBody(req: MedusaRequest, maxBytes: number): Promise<Buffer | null> {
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
