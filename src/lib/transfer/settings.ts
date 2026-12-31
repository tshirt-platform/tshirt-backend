import { isBank } from "./banks"
import { PREFIX_PATTERN } from "./code"
import type { PayMethod } from "./plans"

/** Name of the group in the shop-settings module */
export const PAYMENT_SETTINGS = "payments"
export const DEFAULT_PERCENT = 50
export const DEFAULT_PREFIX = "DH"

export interface PaymentSettings {
  cod: boolean
  deposit: boolean
  full: boolean
  percent: number
  bank: string
  account_number: string
  account_holder: string
  virtual_account: string
  memo_words: string
  code_prefix: string
}

/** A shop that has never opened the page takes cash on delivery, as before */
export const DEFAULT_SETTINGS: PaymentSettings = {
  cod: true, deposit: false, full: false, percent: DEFAULT_PERCENT, bank: "", account_number: "", account_holder: "",
  virtual_account: "", memo_words: "", code_prefix: DEFAULT_PREFIX,
}

export function readSettings(value: Record<string, unknown> | null | undefined): PaymentSettings {
  const v = value ?? {}
  const text = (k: keyof PaymentSettings, fallback = "") => (typeof v[k] === "string" ? (v[k] as string) : fallback)
  const flag = (k: "cod" | "deposit" | "full") => (typeof v[k] === "boolean" ? (v[k] as boolean) : DEFAULT_SETTINGS[k])
  return {
    cod: flag("cod"), deposit: flag("deposit"), full: flag("full"),
    percent: typeof v.percent === "number" ? v.percent : DEFAULT_PERCENT,
    bank: text("bank"), account_number: text("account_number"), account_holder: text("account_holder"),
    virtual_account: text("virtual_account"), memo_words: text("memo_words"), code_prefix: text("code_prefix", DEFAULT_PREFIX),
  }
}

/** What is still missing before a transfer can be recognised, in the admin's words */
export function missingForTransfers(s: PaymentSettings, hasWebhookKey: boolean): string[] {
  return [
    !isBank(s.bank) && "ngân hàng",
    !s.account_number && "số tài khoản",
    !s.account_holder && "tên chủ tài khoản",
    !PREFIX_PATTERN.test(s.code_prefix) && "tiền tố mã thanh toán",
    !hasWebhookKey && "khoá webhook",
  ].filter((m): m is string => typeof m === "string")
}

/** The ways to pay a customer is offered: transfers only once SePay is completely set up */
export function offeredMethods(s: PaymentSettings, hasWebhookKey: boolean): PayMethod[] {
  const ready = missingForTransfers(s, hasWebhookKey).length === 0
  return [s.cod && "cod", ready && s.deposit && "deposit", ready && s.full && "full"].filter((m): m is PayMethod => typeof m === "string")
}

const QR = "https://vietqr.app/img"

/** The picture a banking app scans. A virtual account takes the place of the real one */
export function qrUrl(s: PaymentSettings, amount: number, memo: string): string {
  const params = new URLSearchParams({
    acc: s.virtual_account || s.account_number, bank: s.bank, amount: String(amount), des: memo, template: "compact",
  })
  return `${QR}?${params}`
}
