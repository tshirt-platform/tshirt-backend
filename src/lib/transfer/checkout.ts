import type { Refused } from "../refusal"
import { methodOfProvider, type PayMethod } from "./plans"

export interface CompletedCart {
  completed_at?: string | Date | null
  currency_code?: string | null
  metadata?: Record<string, unknown> | null
  payment_collection?: { payment_sessions?: { provider_id?: string | null }[] | null } | null
}

const PAY_OFF: Refused = { code: "pay_method_off", message: "Cách thanh toán này hiện không dùng được. Hãy tải lại trang và chọn cách khác." }
const VND_ONLY: Refused = { code: "transfer_vnd_only", message: "Chỉ chuyển khoản được với đơn tính bằng tiền Việt Nam." }

/**
 * Why a cart may not become an order. The browser names the way to pay, so one the shop
 * has switched off is refused here and not only hidden. It also says which deposit the customer was shown: that
 * is only compared with the setting, and the order keeps the percentage that passed here.
 */
export function paymentRefusal(cart: CompletedCart, offered: PayMethod[], percent: number): Refused | null {
  // Completing again returns the order that exists already
  if (cart.completed_at) return null
  for (const { provider_id } of cart.payment_collection?.payment_sessions ?? []) {
    const method = methodOfProvider(provider_id)
    if (!method) continue
    if (!offered.includes(method)) return PAY_OFF
    if (method === "cod") continue
    if (cart.currency_code?.toLowerCase() !== "vnd") return VND_ONLY
    const shown = cart.metadata?.deposit_percent
    if (method === "deposit" && shown !== undefined && shown !== null && shown !== percent) {
      return { code: "deposit_changed", message: `Cửa hàng vừa đổi mức đặt cọc thành ${percent}%. Hãy xem lại số tiền rồi đặt hàng lần nữa.`, values: { percent } }
    }
  }
  return null
}
