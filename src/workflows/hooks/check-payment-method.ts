import { MedusaError } from "@medusajs/framework/utils"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { loadSettings } from "../../lib/transfer/deps"
import { methodOfProvider } from "../../lib/transfer/plans"

interface CompletedCart {
  completed_at?: string | Date | null
  payment_collection?: { payment_sessions?: { provider_id?: string | null }[] | null } | null
}

/** The browser names the way to pay, so one the shop has switched off is refused here and not only hidden */
completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  const { completed_at, payment_collection } = cart as CompletedCart
  // Completing again returns the order that exists already
  if (completed_at) return
  const { offered } = await loadSettings(container)
  for (const { provider_id } of payment_collection?.payment_sessions ?? []) {
    const method = methodOfProvider(provider_id)
    if (method && !offered.includes(method)) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Cách thanh toán này hiện không dùng được. Hãy tải lại trang và chọn cách khác.")
    }
  }
})
