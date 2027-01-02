import { Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, addToCartWorkflow, deleteLineItemsStep, deleteLineItemsWorkflow, releaseLockStep } from "@medusajs/medusa/core-flows"
import { parseGroupMember } from "@tshirt-platform/shared"

export type GroupItem = { variant_id: string; quantity: number; metadata: Record<string, unknown> }
type Input = { cart_id: string; group_id: string; items: GroupItem[] }

const findGroupStep = createStep("find-cart-group", async ({ cart_id, group_id }: Omit<Input, "items">, { container }) => {
  const lines = await container.resolve(Modules.CART).listLineItems({ cart_id }, { select: ["id", "metadata"], take: null })
  return new StepResponse(lines.filter((l) => parseGroupMember(l.metadata?.group)?.id === group_id).map((l) => l.id))
})

/**
 * Puts a group into a cart in place of the lines it had. As one workflow, so a refusal leaves those lines where they were.
 * The lines are looked up under the lock of the cart: a request sent twice would otherwise put the group in twice.
 */
export const replaceCartGroupWorkflow = createWorkflow("replace-cart-group", (input: Input) => {
  acquireLockStep({ key: input.cart_id, timeout: 10, ttl: 30 })
  const found = findGroupStep({ cart_id: input.cart_id, group_id: input.group_id })
  const old = transform({ found }, (d) => d.found)

  // Only the lines: working the cart out again while it is empty would take the customer's discount code off it
  when("group-is-replaced", { input, old }, (d) => d.input.items.length > 0 && d.old.length > 0).then(() => {
    deleteLineItemsStep(old)
  })
  when("group-has-items", { input }, (d) => d.input.items.length > 0).then(() => {
    addToCartWorkflow.runAsStep({ input: { cart_id: input.cart_id, items: input.items } })
  })
  when("group-is-removed", { input, old }, (d) => d.input.items.length === 0 && d.old.length > 0).then(() => {
    deleteLineItemsWorkflow.runAsStep({ input: { cart_id: input.cart_id, ids: old } })
  })
  releaseLockStep({ key: input.cart_id })
  return new WorkflowResponse(void 0)
})
