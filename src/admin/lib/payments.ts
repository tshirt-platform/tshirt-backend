import type { PaymentSettingsView } from "../../api/admin/transfers/settings/route"
import type { TestResult } from "../../lib/transfer/self-test"
import type { PaymentSettings } from "../../lib/transfer/settings"
import type { TransactionFilter, TransactionPage, TransactionRow } from "../../lib/transfer/transactions"
import { call, json } from "./api"

export type { PaymentSettings, PaymentSettingsView, TestResult, TransactionFilter, TransactionPage, TransactionRow }

/** Empty means: keep the key that is stored */
export type NewKeys = { webhook_key: string; api_token: string }
export type Handling = { action: "assign"; order: string } | { action: "set_aside" | "same_money" | "more_money" }

export const TRANSACTIONS_PER_PAGE = 20

export async function fetchSettings(): Promise<PaymentSettingsView> {
  return (await call("/admin/transfers/settings")).json()
}

export async function saveSettings(settings: PaymentSettings, keys: NewKeys): Promise<PaymentSettingsView> {
  const body = {
    ...settings,
    ...(keys.webhook_key.trim() ? { webhook_key: keys.webhook_key.trim() } : {}),
    ...(keys.api_token.trim() ? { api_token: keys.api_token.trim() } : {}),
  }
  return (await call("/admin/transfers/settings", json("POST", body))).json()
}

export async function runTest(): Promise<TestResult> {
  return (await call("/admin/transfers/check", json("POST", {}))).json()
}

export async function runSync(): Promise<{ checked: number; added: number }> {
  return (await call("/admin/transfers/sync", json("POST", {}))).json()
}

export async function fetchTransactions(filter: TransactionFilter, page: number): Promise<TransactionPage> {
  const params = new URLSearchParams({
    filter, limit: String(TRANSACTIONS_PER_PAGE), offset: String((page - 1) * TRANSACTIONS_PER_PAGE),
  })
  return (await call(`/admin/transfers/transactions?${params}`)).json()
}

export async function handleTransaction(id: string, handling: Handling): Promise<void> {
  await call(`/admin/transfers/transactions/${id}`, json("POST", handling))
}

/** 40 letters and digits from the browser's own secure source */
export const randomKey = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => b.toString(16).padStart(2, "0")).join("")
