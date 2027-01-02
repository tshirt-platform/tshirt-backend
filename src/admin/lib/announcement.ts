import type { announcementState } from "../../lib/site/announcement"

type State = ReturnType<typeof announcementState>
export const STATES: Record<State, { text: string; color: "green" | "orange" | "grey" }> = {
  off: { text: "Đang tắt", color: "grey" },
  waiting: { text: "Chưa tới ngày", color: "orange" },
  shown: { text: "Đang hiện", color: "green" },
  over: { text: "Đã hết ngày", color: "orange" },
}

/** The shop thinks in Vietnam's time, wherever the computer of the person typing is set to */
const HOURS = 7
const ZONE = "+07:00"

/** What a field for date and time holds */
export const toField = (iso: string | null): string => (iso ? new Date(Date.parse(iso) + HOURS * 3600_000).toISOString().slice(0, 16) : "")

/** Null while the field is empty or only half filled in */
export function fromField(value: string): string | null {
  const at = Date.parse(`${value}:00${ZONE}`)
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) && !Number.isNaN(at) ? new Date(at).toISOString() : null
}
