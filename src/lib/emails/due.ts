import type { PrintJobStatus } from "@tshirt-platform/shared"
import { deriveStatus } from "../print-board/board"
import type { Kind } from "./kinds"
import { countsFrom, MAX_AGE_MS, type EmailSettings, type Since } from "./settings"

const HOUR_MS = 3600_000
/** A reminder this late after its hour would only confuse */
const REMIND_FOR_MS = 48 * HOUR_MS
/** How long after an order its reminder can still be due */
export const remindUntil = ({ reminder_hours }: Pick<EmailSettings, "reminder_hours">): number => reminder_hours * HOUR_MS + REMIND_FOR_MS

/** An order as far as its emails are concerned */
export interface Snapshot {
  created_at: Date
  canceled: boolean
  canceled_at: Date | null
  jobs: { status: PrintJobStatus; updated_at: Date }[]
  /** Null for an order that is not paid by transfer */
  transfer: { waiting: boolean; released_at: Date | null; received: number } | null
}

const STAGE_KIND: Partial<Record<PrintJobStatus, Kind>> = { processing: "printing", shipped: "shipped", delivered: "delivered" }

/** Where the whole order stands: its least advanced print decides, so several prints never give several emails */
export const stageOf = ({ canceled, jobs }: Snapshot): PrintJobStatus | null =>
  canceled ? "cancelled" : jobs.length > 0 ? deriveStatus(jobs) : null

const latest = (dates: Date[]): Date => new Date(Math.max(...dates.map((d) => d.getTime())))

/** What is true of the order now and worth an email, with the moment it became true */
export function happened(order: Snapshot, settings: Pick<EmailSettings, "reminder_hours">, now = Date.now()): { kind: Kind; at: Date }[] {
  const stage = stageOf(order)
  if (stage === "cancelled") {
    const at = order.canceled_at ?? (order.jobs.length > 0 ? latest(order.jobs.map((j) => j.updated_at)) : order.created_at)
    return [{ kind: "cancelled", at }]
  }
  const found: { kind: Kind; at: Date }[] = [
    { kind: "order_placed", at: order.created_at },
    { kind: "new_order", at: order.created_at },
  ]
  const { transfer } = order
  if (transfer && !transfer.waiting && transfer.received > 0 && transfer.released_at) found.push({ kind: "paid", at: transfer.released_at })
  const remindAt = order.created_at.getTime() + settings.reminder_hours * HOUR_MS
  if (transfer?.waiting && now >= remindAt && now < order.created_at.getTime() + remindUntil(settings)) {
    // Counted from the order, so switching reminders on does not write to everybody who never paid
    found.push({ kind: "transfer_reminder", at: order.created_at })
  }
  const kind = stage && STAGE_KIND[stage]
  if (kind) found.push({ kind, at: latest(order.jobs.filter((j) => j.status === stage).map((j) => j.updated_at)) })
  return found
}

/** The emails this order should have by now. Nothing from before a kind was switched on, and nothing old */
export function dueEmails(order: Snapshot, settings: EmailSettings, since: Since, now = Date.now()): { kind: Kind; at: Date }[] {
  return happened(order, settings, now).flatMap(({ kind, at }) => {
    const from = countsFrom(settings, since, kind)
    const oldest = kind === "transfer_reminder" ? 0 : now - MAX_AGE_MS
    return from !== null && at.getTime() >= from && at.getTime() >= oldest
      // Among the emails of an order a reminder has its place when it is due
      ? [{ kind, at: kind === "transfer_reminder" ? new Date(at.getTime() + settings.reminder_hours * HOUR_MS) : at }] : []
  })
}

/** Why an email that was due is not sent after all, or null. Hours may pass between the two */
export function outdated(kind: Kind, order: Snapshot): string | null {
  const stage = stageOf(order)
  if (kind === "cancelled") return stage === "cancelled" ? null : "Đơn không còn ở trạng thái huỷ."
  if (kind === "new_order") return null
  if (stage === "cancelled") return "Đơn đã huỷ trước khi mail này kịp đi."
  if (kind === "transfer_reminder") return order.transfer?.waiting ? null : "Tiền đã về nên không cần nhắc nữa."
  // "We will look at the print first" and "we will start printing" are old news by then
  if ((kind === "order_placed" || kind === "paid") && stage && STAGE_KIND[stage]) return "Đơn đã sang bước in nên mail này không còn đúng."
  const own = (Object.keys(STAGE_KIND) as PrintJobStatus[]).find((s) => STAGE_KIND[s] === kind)
  return own && own !== stage ? "Đơn đã sang bước khác trước khi mail này kịp đi." : null
}

