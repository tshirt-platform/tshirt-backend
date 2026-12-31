import { methodOfProvider, type PayMethod } from "./plans"

export interface CompletedCart {
  completed_at?: string | Date | null
  currency_code?: string | null
  metadata?: Record<string, unknown> | null
  payment_collection?: { payment_sessions?: { provider_id?: string | null }[] | null } | null
}

/**
 * Why a cart may not become an order, in the customer's words. The browser names the way to pay, so one the shop
 * has switched off is refused here and not only hidden. It also says which deposit the customer was shown: that
 * is only compared with the setting, and the order keeps the percentage that passed here.
 */
export function paymentRefusal(cart: CompletedCart, offered: PayMethod[], percent: number): string | null {
  // Completing again returns the order that exists already
  if (cart.completed_at) return null
  for (const { provider_id } of cart.payment_collection?.payment_sessions ?? []) {
    const method = methodOfProvider(provider_id)
    if (!method) continue
    if (!offered.includes(method)) return "Cách thanh toán này hiện không dùng được. Hãy tải lại trang và chọn cách khác."
    if (method === "cod") continue
    if (cart.currency_code?.toLowerCase() !== "vnd") return "Chỉ chuyển khoản được với đơn tính bằng tiền Việt Nam."
    const shown = cart.metadata?.deposit_percent
    if (method === "deposit" && shown !== undefined && shown !== null && shown !== percent) {
      return `Cửa hàng vừa đổi mức đặt cọc thành ${percent}%. Hãy xem lại số tiền rồi đặt hàng lần nữa.`
    }
  }
  return null
}
