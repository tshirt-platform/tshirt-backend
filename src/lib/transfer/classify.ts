import { compact } from "./code"
import type { Incoming } from "./incoming"

export type TransactionStatus = "matched" | "unmatched" | "wrong_account" | "outgoing" | "ignored"

/** The account the shop asks customers to pay into, and the virtual one in front of it */
export interface ShopAccount {
  number: string
  virtual: string
}

/** What a new transaction is. Money leaving the account or reaching another one never pays for an order by itself */
export function classify(facts: Pick<Incoming, "direction" | "account_number">, account: ShopAccount, codeIsKnown: boolean): TransactionStatus {
  if (facts.direction === "out") return "outgoing"
  const ours = [account.number, account.virtual].map(compact).filter(Boolean)
  if (!ours.includes(compact(facts.account_number))) return "wrong_account"
  return codeIsKnown ? "matched" : "unmatched"
}
