import { createWorkflow, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { addToCartWorkflow, deleteLineItemsWorkflow } from "@medusajs/medusa/core-flows"

export type GroupItem = { variant_id: string; quantity: number; metadata: Record<string, unknown> }
type Input = { cart_id: string; remove: string[]; items: GroupItem[] }

/** Puts a group into a cart in place of the lines it had. As one workflow, so a refusal leaves those lines where they were */
export const replaceCartGroupWorkflow = createWorkflow("replace-cart-group", (input: Input) => {
  when("group-was-there", { input }, (d) => d.input.remove.length > 0).then(() => {
    deleteLineItemsWorkflow.runAsStep({ input: { cart_id: input.cart_id, ids: input.remove } })
  })
  when("group-has-items", { input }, (d) => d.input.items.length > 0).then(() => {
    addToCartWorkflow.runAsStep({ input: { cart_id: input.cart_id, items: input.items } })
  })
  return new WorkflowResponse(void 0)
})
