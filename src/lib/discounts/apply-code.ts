import type { MedusaContainer } from "@medusajs/framework/types"
import { PromotionActions } from "@medusajs/framework/utils"
import { updateCartPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { computeFor, loadCart, promotions, worksAlone, type DiscountCart, type Scope } from "./cart"
import { PROBLEM, problemAfter, problemBefore, type CodePromotion, type Problem } from "./code-problem"
import { isTierCode } from "./tiers"

export type Applied = { code: string } | { problem: Problem; message: string } | { closed: string }

const RELATIONS = ["rules", "application_method", "application_method.target_rules", "application_method.buy_rules", "campaign", "campaign.budget"]

/** Customers type codes as they please; the shop may have written it in small letters */
async function findPromotion(scope: Scope, typed: string): Promise<CodePromotion | null> {
  const literal = typed.replace(/[\\%_]/g, (c) => `\\${c}`)
  const filters = { code: { $ilike: literal } } as Parameters<ReturnType<typeof promotions>["listPromotions"]>[0]
  const found = (await promotions(scope).listPromotions(filters, { relations: RELATIONS, take: 10 })) as unknown as CodePromotion[]
  return found.find((p) => p.code === typed) ?? found[0] ?? null
}

const closedReason = (cart: DiscountCart | null): string | null => {
  if (!cart || cart.completed_at) return "Giỏ hàng này không còn mở. Hãy tải lại trang."
  return (cart.items ?? []).length === 0 ? "Giỏ hàng đang trống." : null
}

const put = (container: MedusaContainer, cartId: string, codes: string[]) =>
  updateCartPromotionsWorkflow(container).run({
    input: { cart_id: cartId, promo_codes: codes, action: PromotionActions.REPLACE, force_refresh_payment_collection: true },
  })

/**
 * Puts one code on a cart in place of the one it had: a customer uses one code per order. It is tried first without
 * writing anything, so a code that does not work leaves the cart as it was.
 */
export async function applyCode(container: MedusaContainer, cartId: string, typed: string): Promise<Applied> {
  const cart = await loadCart(container, cartId)
  const closed = closedReason(cart)
  if (!cart || closed) return { closed: closed ?? "" }

  const refuse = (problem: Problem): Applied => ({ problem, message: PROBLEM[problem] })
  const promotion = await findPromotion(container, typed)
  const before = problemBefore(promotion, { currency: cart.currency_code, email: cart.email })
  if (before || !promotion?.code) return refuse(before ?? "unknown")

  const { code } = promotion
  const actions = await computeFor(container, cart, [code])
  const adds = actions.filter((a) => a.action.startsWith("add"))
  if (!adds.some((a) => a.code === code)) {
    return refuse(problemAfter(promotion, {
      skipped: actions.some((a) => a.code === code && !a.action.startsWith("remove")),
      hasShipping: (cart.shipping_methods ?? []).length > 0,
      beaten: adds.some((a) => isTierCode(a.code)) && (await worksAlone(container, cart, code)),
    }))
  }
  await put(container, cartId, [code])
  return { code }
}

/** Takes the customer's code off; discounts the shop gives by itself stay */
export async function removeCode(container: MedusaContainer, cartId: string): Promise<string | null> {
  const cart = await loadCart(container, cartId)
  if (!cart || cart.completed_at) return closedReason(cart)
  await put(container, cartId, [])
  return null
}
