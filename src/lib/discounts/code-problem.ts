import { isTierCode } from "./tiers"

interface Rule {
  attribute?: string | null
  operator?: string | null
  values?: { value?: string | null }[] | null
}

/** The slice of a Medusa promotion that says why it may not work */
export interface CodePromotion {
  code?: string | null
  status?: string | null
  is_automatic?: boolean
  type?: string | null
  limit?: number | null
  used?: number | null
  rules?: Rule[] | null
  application_method?: {
    target_type?: string | null
    currency_code?: string | null
    type?: string | null
    target_rules?: Rule[] | null
    buy_rules?: Rule[] | null
  } | null
  campaign?: {
    starts_at?: string | Date | null
    ends_at?: string | Date | null
    budget?: { type?: string | null; limit?: unknown; used?: unknown; attribute?: string | null } | null
  } | null
}

export const PROBLEM = {
  unknown: "Mã này không dùng được. Hãy kiểm tra lại từng chữ của mã.",
  expired: "Mã này đã hết hạn.",
  used_up: "Mã này đã hết lượt dùng.",
  products: "Mã này không áp dụng cho sản phẩm trong giỏ.",
  more_products: "Giỏ hàng chưa đủ sản phẩm theo điều kiện của mã này.",
  shipping: "Mã này giảm phí vận chuyển. Hãy nhập ở bước thanh toán, sau khi chọn cách giao hàng.",
  email: "Mỗi khách chỉ dùng mã này được một số lần. Hãy điền email ở bước thanh toán rồi nhập lại mã.",
  not_met: "Đơn hàng chưa đủ điều kiện dùng mã này.",
  minimum: "Đơn hàng chưa đủ số tiền tối thiểu để dùng mã này.",
  better: "Giỏ hàng đang được giảm theo số lượng nhiều hơn mã này. Cửa hàng chỉ tính một mức giảm có lợi hơn cho bạn.",
} as const
export type Problem = keyof typeof PROBLEM

const PER_CUSTOMER = ["use_by_attribute", "spend_by_attribute"]

/**
 * What can be said before trying the code on a cart. A code that is switched off, has not started, belongs to an
 * automatic promotion or is meant for certain customers gets the same answer as one that never existed.
 */
export function problemBefore(p: CodePromotion | null, cart: { currency: string; email?: string | null }, now = new Date()): Problem | null {
  const method = p?.application_method
  if (!p || !method || p.is_automatic || isTierCode(p.code) || p.status !== "active") return "unknown"
  const { starts_at, ends_at, budget } = p.campaign ?? {}
  if (starts_at && new Date(starts_at) > now) return "unknown"
  if (ends_at && new Date(ends_at) <= now) return "expired"
  if (method.currency_code && method.currency_code.toLowerCase() !== cart.currency.toLowerCase()) return "unknown"
  if (typeof p.limit === "number" && (p.used ?? 0) >= p.limit) return "used_up"
  const perCustomer = PER_CUSTOMER.includes(budget?.type ?? "")
  if (budget?.limit && !perCustomer && Number(budget.used ?? 0) >= Number(budget.limit)) return "used_up"
  if (perCustomer && budget?.attribute === "customer_email" && !cart.email) return "email"
  // Nobody signs in here, so a code counted by account can never work
  return perCustomer && budget?.attribute !== "customer_email" ? "unknown" : null
}

/** What can be said when Medusa gave nothing off for a code that is otherwise in order */
export function problemAfter(p: CodePromotion, tried: { skipped: boolean; hasShipping: boolean; beaten: boolean }): Problem {
  const method = p.application_method
  if (tried.skipped) return "used_up"
  if ((p.rules ?? []).some((r) => r.attribute?.startsWith("customer"))) return "unknown"
  if (method?.target_type === "shipping_methods" && !tried.hasShipping) return "shipping"
  if (tried.beaten) return "better"
  if ((p.rules ?? []).length > 0) return "not_met"
  if (p.type === "buyget") return "more_products"
  return method?.target_type === "items" && (method.target_rules ?? []).length > 0 ? "products" : "not_met"
}
