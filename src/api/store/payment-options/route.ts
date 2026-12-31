import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadSettings } from "../../../lib/transfer/deps"
import { PROVIDER_ID } from "../../../lib/transfer/plans"

/** The ways to pay the shop has switched on, in the order they are shown */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const { offered, settings } = await loadSettings(req.scope)
  res.json({
    payment_options: offered.map((id) => ({
      id, provider_id: PROVIDER_ID[id], percent: id === "deposit" ? settings.percent : null,
    })),
  })
}
