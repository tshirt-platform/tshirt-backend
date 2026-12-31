/** Part now and the rest on delivery, or everything now */
export type TransferPlan = "deposit" | "full"
export type PayMethod = "cod" | TransferPlan

/** Medusa builds these from the provider's identifier and the ids in medusa-config.ts */
export const PROVIDER_ID: Record<PayMethod, string> = {
  cod: "pp_system_default",
  deposit: "pp_sepay_deposit",
  full: "pp_sepay_full",
}
export const TRANSFER_PROVIDER_IDS = [PROVIDER_ID.deposit, PROVIDER_ID.full]

export const PLAN_LABEL: Record<TransferPlan, string> = {
  deposit: "Đặt cọc bằng chuyển khoản",
  full: "Chuyển khoản đủ",
}

export function planOfProvider(providerId: string | null | undefined): TransferPlan | null {
  if (providerId === PROVIDER_ID.deposit) return "deposit"
  return providerId === PROVIDER_ID.full ? "full" : null
}

export function methodOfProvider(providerId: string | null | undefined): PayMethod | null {
  return providerId === PROVIDER_ID.cod ? "cod" : planOfProvider(providerId)
}

const THOUSAND = 1000

/** The deposit is a whole number of thousands, at least one and never more than the order. The store shows the same sum */
export function depositOf(total: number, percent: number): number {
  const rounded = Math.round((total * percent) / 100 / THOUSAND) * THOUSAND
  return Math.min(total, Math.max(THOUSAND, rounded))
}

/** What has to arrive before the order is printed */
export const dueOf = (plan: TransferPlan, total: number, percent: number): number =>
  plan === "full" ? total : depositOf(total, percent)
