import type { MedusaContainer } from "@medusajs/framework/types"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { discountRefusal } from "../../lib/discounts/cart"
import { refusedError, type Refused } from "../../lib/refusal"
import { loadGroup } from "../../lib/site/load"
import { closedRefusal } from "../../lib/site/opening"
import { quantityRefusal } from "../../lib/site/quantity"
import { paymentRefusal, type CompletedCart } from "../../lib/transfer/checkout"
import { loadSettings } from "../../lib/transfer/deps"

/** Says why this cart may not become an order, or null */
type Cart = CompletedCart & { id: string; items?: { quantity?: unknown }[] | null }
type Check = (cart: Cart, container: MedusaContainer) => Promise<Refused | null>

const isOpen: Check = async (cart, container) => closedRefusal(cart, await loadGroup(container, "status"))

const paysAsOffered: Check = async (cart, container) => {
  const { offered, settings } = await loadSettings(container)
  return paymentRefusal(cart, offered, settings.percent)
}

const discountsStillHold: Check = async (cart, container) => discountRefusal(container, cart.id)

/** Carts last for weeks, and the limit may have been lowered since this one was filled */
const notTooMany: Check = async (cart, container) =>
  cart.completed_at ? null : quantityRefusal(cart.items ?? [], (await loadGroup(container, "selling")).max_quantity)

/** Medusa takes one handler for this hook, so everything that can stop an order is listed here. The first reason is told */
const CHECKS: Check[] = [isOpen, notTooMany, paysAsOffered, discountsStillHold]

completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  for (const check of CHECKS) {
    const refusal = await check(cart as Cart, container)
    if (refusal) throw refusedError(refusal)
  }
})
