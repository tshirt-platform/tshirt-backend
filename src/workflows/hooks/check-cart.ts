import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { discountRefusal } from "../../lib/discounts/cart"
import { loadGroup } from "../../lib/site/load"
import { closedRefusal } from "../../lib/site/opening"
import { paymentRefusal, type CompletedCart } from "../../lib/transfer/checkout"
import { loadSettings } from "../../lib/transfer/deps"

/** Says why this cart may not become an order, in the customer's words, or null */
type Check = (cart: CompletedCart & { id: string }, container: MedusaContainer) => Promise<string | null>

const isOpen: Check = async (cart, container) => closedRefusal(cart, await loadGroup(container, "status"))

const paysAsOffered: Check = async (cart, container) => {
  const { offered, settings } = await loadSettings(container)
  return paymentRefusal(cart, offered, settings.percent)
}

const discountsStillHold: Check = async (cart, container) => discountRefusal(container, cart.id)

/** Medusa takes one handler for this hook, so everything that can stop an order is listed here. The first reason is told */
const CHECKS: Check[] = [isOpen, paysAsOffered, discountsStillHold]

completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  for (const check of CHECKS) {
    const refusal = await check(cart as CompletedCart & { id: string }, container)
    if (refusal) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, refusal)
  }
})
