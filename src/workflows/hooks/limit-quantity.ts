import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { addToCartWorkflow, createCartWorkflow, updateLineItemInCartWorkflow } from "@medusajs/medusa/core-flows"
import { refusedError, type Refused } from "../../lib/refusal"
import { loadGroup } from "../../lib/site/load"
import { afterAdding, quantityRefusal } from "../../lib/site/quantity"

const most = async (container: MedusaContainer) => (await loadGroup(container, "selling")).max_quantity

const stopAt = (refusal: Refused | null) => {
  if (refusal) throw refusedError(refusal)
}

createCartWorkflow.hooks.validate(async ({ input }, { container }) => {
  stopAt(quantityRefusal(afterAdding([], input.items ?? []), await most(container)))
})

// Both run while the cart is locked. A cart that got too large before the shop lowered the limit is met by check-cart.ts
addToCartWorkflow.hooks.validate(async ({ input, cart }, { container }) => {
  const added = input.items ?? []
  const variants = added.flatMap((i) => i.variant_id ?? [])
  const existing = await container.resolve(Modules.CART).listLineItems({ cart_id: cart.id, variant_id: variants }, { select: ["id", "variant_id", "quantity", "metadata"], take: null })
  stopAt(quantityRefusal(afterAdding(existing, added), await most(container)))
})

updateLineItemInCartWorkflow.hooks.validate(async ({ input }, { container }) => {
  const { quantity } = input.update
  if (quantity !== undefined) stopAt(quantityRefusal([{ quantity }], await most(container)))
})
