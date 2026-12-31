import type { JobRow } from "./board"
import { customerName, type OrderRow } from "./view"

/** Lower case without Vietnamese accents, so "nguyen" finds "Nguyễn" */
const plain = (s: string) =>
  s.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim()

const compact = (s: string) => plain(s).replace(/[\s.\-]/g, "")

/** Order number ("12" or "#12"), customer name, phone, email or tracking number */
export function matchesSearch(q: string, order: OrderRow, jobs: Pick<JobRow, "tracking_number">[]): boolean {
  const wanted = plain(q)
  const number = /^#?(\d+)$/.exec(wanted)
  if (number && Number(number[1]) === order.display_id) return true
  if (wanted.startsWith("#")) return false

  if (plain(customerName(order)).includes(wanted)) return true
  if (plain(order.email ?? "").includes(wanted)) return true

  // One or two digits would match nearly every phone number
  const code = compact(q)
  if (code.length < 3) return false
  return [order.shipping_address?.phone, ...jobs.map((j) => j.tracking_number)].some((v) => v && compact(v).includes(code))
}
