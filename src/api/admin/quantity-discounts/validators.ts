import { z } from "zod"
import type { QuantityTiers } from "../../../lib/discounts/tiers"

export const MAX_TIERS = 10
const from = { message: "Số lượng phải là số nguyên từ 2 đến 1.000." }
const percent = { message: "Phần trăm giảm phải là số nguyên từ 1 đến 90." }
const number = (error: { message: string }) => z.number({ required_error: error.message, invalid_type_error: error.message }).int(error)
const flag = z.boolean({ required_error: "Thiếu lựa chọn bật hoặc tắt.", invalid_type_error: "Lựa chọn không hợp lệ." })

export const tiersSchema = z.object({
  enabled: flag,
  combine: flag,
  tiers: z.array(z.object({ from: number(from).min(2, from).max(1000, from), percent: number(percent).min(1, percent).max(90, percent) }),
    { required_error: "Thiếu các mức giảm.", invalid_type_error: "Các mức giảm không hợp lệ." })
    .max(MAX_TIERS, `Tối đa ${MAX_TIERS} mức giảm.`),
})

/** The server takes the best row by quantity, so a larger quantity with a smaller discount would be a mistake */
export function refuseTiers({ enabled, tiers }: QuantityTiers): string | null {
  if (enabled && tiers.length === 0) return "Hãy thêm ít nhất một mức giảm rồi mới bật."
  const sorted = [...tiers].sort((a, b) => a.from - b.from)
  for (const [i, tier] of sorted.entries()) {
    const before = sorted[i - 1]
    if (!before) continue
    if (before.from === tier.from) return `Có hai mức cùng bắt đầu từ ${tier.from} sản phẩm. Hãy bỏ bớt một mức.`
    if (before.percent >= tier.percent) {
      return `Từ ${tier.from} sản phẩm giảm ${tier.percent}%, không nhiều hơn mức từ ${before.from} sản phẩm (${before.percent}%). Mua nhiều hơn phải được giảm nhiều hơn.`
    }
  }
  return null
}
