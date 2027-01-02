import type { MedusaContainer } from "@medusajs/framework/types"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { discountRefusal } from "../../lib/discounts/cart"
import { depositRefusal, designRefusal, groupRefusal } from "../../lib/group-orders/rules"
import { refusedError, type Refused } from "../../lib/refusal"
import { loadGroup } from "../../lib/site/load"
import { closedRefusal } from "../../lib/site/opening"
import { quantityRefusal } from "../../lib/site/quantity"
import { feeRefusal } from "../../lib/surcharges/cart"
import { paymentRefusal, type CompletedCart } from "../../lib/transfer/checkout"
import { loadSettings } from "../../lib/transfer/deps"
import { methodOfProvider } from "../../lib/transfer/plans"

/** Says why this cart may not become an order, or null */
type Cart = CompletedCart & { id: string; items?: { id: string; title?: string | null; product_title?: string | null; quantity?: unknown; metadata?: Record<string, unknown> | null }[] | null }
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

/** The browser builds the lines of a group, and one that cannot be read would leave the order without print jobs */
const groupsAreWhole: Check = async (cart, container) =>
  cart.completed_at ? null : groupRefusal(cart.items ?? [], (await loadGroup(container, "selling")).max_group)

const allHaveDesigns: Check = async (cart) => (cart.completed_at ? null : designRefusal(cart.items ?? []))

const groupsPayAhead: Check = async (cart, container) => {
  if (cart.completed_at) return null
  const [{ offered }, { group_deposit_from }] = await Promise.all([loadSettings(container), loadGroup(container, "selling")])
  const sessions = cart.payment_collection?.payment_sessions ?? []
  const method = sessions.map((s) => methodOfProvider(s.provider_id)).find((m) => m === "cod") ?? null
  return depositRefusal(cart.items ?? [], group_deposit_from, method, offered)
}

const feesStillHold: Check = async (cart, container) => feeRefusal(container, cart.id)

/** Medusa takes one handler for this hook, so everything that can stop an order is listed here. The first reason is told */
const CHECKS: Check[] = [isOpen, notTooMany, groupsAreWhole, allHaveDesigns, paysAsOffered, groupsPayAhead, feesStillHold, discountsStillHold]

completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  for (const check of CHECKS) {
    const refusal = await check(cart as Cart, container)
    if (refusal) throw refusedError(refusal)
  }
})
