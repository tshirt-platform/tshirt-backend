import { z } from "zod"
import { compact } from "./code"

/** One bank transaction, the same whether SePay pushed it or we fetched it */
export interface Incoming {
  /** SePay numbers a transaction in webhooks and gives it a UUID in its API: they name the same money */
  source: "webhook" | "api"
  source_id: string
  bank: string
  account_number: string
  sub_account: string
  direction: "in" | "out"
  amount: number
  code: string | null
  content: string
  description: string
  reference: string
  happened_at: Date
}

/** Postgres refuses a NUL character, and one in a memo must not lose the money */
const clean = (v: string | number): string => String(v).replaceAll("\u0000", "")
const text = z.union([z.string(), z.number()]).nullish().transform((v) => (v === null || v === undefined ? "" : clean(v)))
const amount = z.coerce.number().finite().min(0)

/** Bank time in Vietnam, "2024-07-02 11:08:33". An unreadable one becomes now: the money still counts */
export function vietnamTime(value: string): Date {
  const parts = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)$/.exec(value.trim())
  const date = new Date(parts ? `${parts[1]}T${parts[2].length === 5 ? `${parts[2]}:00` : parts[2]}+07:00` : value)
  return Number.isNaN(date.getTime()) ? new Date() : date
}

const webhookSchema = z.object({
  id: z.union([z.string().min(1), z.number()]).transform(clean),
  gateway: text, transactionDate: text, accountNumber: text.pipe(z.string().min(1)), subAccount: text, code: text,
  content: text, description: text, referenceCode: text,
  transferType: z.enum(["in", "out"]),
  transferAmount: amount,
})

/** Null when the body is not a transaction */
export function fromWebhook(body: unknown): Incoming | null {
  const parsed = webhookSchema.safeParse(body)
  if (!parsed.success) return null
  const t = parsed.data
  return {
    source: "webhook", source_id: t.id, bank: t.gateway, account_number: t.accountNumber, sub_account: t.subAccount,
    direction: t.transferType, amount: t.transferAmount, code: t.code || null, content: t.content,
    description: t.description, reference: t.referenceCode, happened_at: vietnamTime(t.transactionDate),
  }
}

const apiSchema = z.object({
  id: z.string().min(1).transform(clean),
  transaction_date: text, account_number: text.pipe(z.string().min(1)), va: text, code: text, transaction_content: text,
  reference_number: text, bank_brand_name: text,
  amount_in: z.coerce.number().finite().nullish(),
  amount_out: z.coerce.number().finite().nullish(),
})

export function fromApi(row: unknown): Incoming | null {
  const parsed = apiSchema.safeParse(row)
  if (!parsed.success) return null
  const t = parsed.data
  const incoming = Number(t.amount_in ?? 0) > 0
  return {
    source: "api", source_id: t.id, bank: t.bank_brand_name, account_number: t.account_number, sub_account: t.va,
    direction: incoming ? "in" : "out", amount: Number((incoming ? t.amount_in : t.amount_out) ?? 0),
    code: t.code || null, content: t.transaction_content, description: "", reference: t.reference_number,
    happened_at: vietnamTime(t.transaction_date),
  }
}

type Comparable = Pick<Incoming, "direction" | "account_number" | "reference" | "content" | "happened_at"> & { amount: number }

export const DAY_MS = 24 * 60 * 60 * 1000

/** Whether a pushed and a fetched transaction are the same transfer, which share no id */
export function sameTransfer(a: Comparable, b: Comparable): boolean {
  if (a.direction !== b.direction || a.amount !== b.amount) return false
  if (compact(a.account_number) !== compact(b.account_number)) return false
  const apart = Math.abs(a.happened_at.getTime() - b.happened_at.getTime())
  const [refA, refB] = [compact(a.reference), compact(b.reference)]
  if (refA && refB) return refA === refB && apart <= DAY_MS
  // Some banks give no reference: then the same words at the same minute
  return apart <= 60_000 && compact(a.content) === compact(b.content)
}
