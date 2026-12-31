import { MedusaError } from "@medusajs/framework/utils"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { paymentRefusal, type CompletedCart } from "../../lib/transfer/checkout"
import { loadSettings } from "../../lib/transfer/deps"

completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  const { offered, settings } = await loadSettings(container)
  const refusal = paymentRefusal(cart as CompletedCart, offered, settings.percent)
  if (refusal) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, refusal)
})
