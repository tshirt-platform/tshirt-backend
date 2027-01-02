import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { refreshCartItemsWorkflow } from "@medusajs/medusa/core-flows"
import { applyFees } from "../../lib/surcharges/cart"

/**
 * Every change to a cart ends in this workflow, and this hook runs before it works out discounts and totals. Medusa
 * means it for choosing prices of products; a fee that depends on the design of a line has no other place.
 */
refreshCartItemsWorkflow.hooks.setPricingContext(async ({ cart_id }, { container }) => {
  await applyFees(container, cart_id)
  return new StepResponse({})
})
