import type { SiteGroups } from "./groups"

type Announcement = SiteGroups["announcement"]

/** Where the bar stands at a moment. The shop sees this, and customers only see "shown" */
export function announcementState({ on, starts_at, ends_at }: Announcement, now = Date.now()): "off" | "waiting" | "shown" | "over" {
  if (!on) return "off"
  if (ends_at && Date.parse(ends_at) <= now) return "over"
  return starts_at && Date.parse(starts_at) > now ? "waiting" : "shown"
}

/** What the store shows above its pages, or null */
export const announcementForStore = (a: Announcement, now = Date.now()) =>
  announcementState(a, now) === "shown" ? { text: a.text, link_label: a.link_label, link_href: a.link_href } : null
