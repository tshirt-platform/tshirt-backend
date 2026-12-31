import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readRawBody } from "../../../lib/raw-body"
import { ledger, loadSettings } from "../../../lib/transfer/deps"
import { fromWebhook } from "../../../lib/transfer/incoming"
import { settleLater } from "../../../lib/transfer/settle"
import { isFromSepay, looksSigned } from "../../../lib/transfer/signature"

const MAX_BYTES = 64 * 1024

/**
 * SePay reports a transaction. Anything but 200 with {"success": true} makes it try again, so that is the
 * answer once the transaction is safely written down, and never before.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const headers = {
    signature: req.get("x-sepay-signature"), timestamp: req.get("x-sepay-timestamp"), authorization: req.get("authorization"),
  }
  const refuse = () => void res.status(401).json({ success: false, message: "Unauthorized" })
  if (!looksSigned(headers)) return refuse()

  const body = await readRawBody(req, MAX_BYTES)
  if (!body) return void res.status(413).json({ success: false, message: "Too large" })

  const { settings, webhookKey } = await loadSettings(req.scope)
  if (!isFromSepay(webhookKey, headers, body)) return refuse()

  const logger = req.scope.resolve("logger")
  const incoming = fromWebhook(parse(body))
  if (!incoming) {
    logger.error("SePay webhook: signed, but the body is not a transaction. Its content type must be application/json")
    return void res.status(400).json({ success: false, message: "Not a transaction" })
  }
  // SePay's "Gửi thử" and ours send number 0 with made-up data
  if (incoming.source_id === "0") return void res.status(200).json({ success: true, test: true })

  try {
    const account = { number: settings.account_number, virtual: settings.virtual_account }
    const { transaction, known } = await ledger(req.scope).record(incoming, account)
    res.status(200).json({ success: true })
    if (!known && transaction?.status === "matched" && transaction.order_id) void settleLater(req.scope, transaction.order_id)
  } catch (e) {
    logger.error(`SePay webhook: transaction ${incoming.source_id} not recorded: ${e instanceof Error ? e.message : String(e)}`)
    res.status(500).json({ success: false, message: "Try again" })
  }
}

function parse(body: Buffer): unknown {
  try {
    return JSON.parse(body.toString("utf8"))
  } catch {
    return null
  }
}
