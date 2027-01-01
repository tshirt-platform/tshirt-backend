import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { compose, sampleOrder } from "../../../../lib/emails/compose"
import { loadEmails } from "../../../../lib/emails/deps"
import { storeUrlOf } from "../../../../lib/emails/addresses"
import { kindProblem } from "../../../../lib/emails/form"
import { KIND_INFO, KINDS } from "../../../../lib/emails/kinds"
import { loadBrand } from "../../../../lib/shop-brand"

const bodySchema = z.object({ kind: z.enum(KINDS), subject: z.string().max(200).nullable(), body: z.string().max(5000).nullable() })

/** What a customer would get, with the text on screen and an order that does not exist */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const body = bodySchema.safeParse(req.body ?? {})
  const problem = body.success ? kindProblem(body.data.kind, body.data) : "Tiêu đề hoặc nội dung quá dài."
  if (!body.success || problem) {
    res.status(400).json({ message: problem })
    return
  }
  const { kind, subject, body: text } = body.data
  const [{ settings }, brand] = await Promise.all([loadEmails(req.scope), loadBrand(req.scope)])
  const store = storeUrlOf(settings) ?? "https://example.com"
  const template = { subject: subject?.trim() || KIND_INFO[kind].subject, body: text?.trim() || KIND_INFO[kind].body }
  res.json(compose(template, sampleOrder(store, kind, brand), brand, store))
}
