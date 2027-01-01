import type { SiteGroups } from "./groups"

/** Why a cart may not become an order while the shop takes none. Completing again returns an order that exists already */
export function closedRefusal(cart: { completed_at?: string | Date | null }, status: SiteGroups["status"]): string | null {
  if (status.open || cart.completed_at) return null
  return `Cửa hàng đang tạm ngừng nhận đơn. Giỏ hàng và thiết kế của bạn vẫn còn.${status.notice ? ` ${status.notice}` : ""}`
}
