import { KIND_INFO, KINDS, type Kind } from "./kinds"

/** Name of the group in the shop-settings module, and of the one secret in it */
export const EMAIL_SETTINGS = "emails"
export const PASSWORD = "smtp_password"

export const SECURITIES = ["tls", "starttls", "none"] as const
export type Security = (typeof SECURITIES)[number]
export const PRESETS = ["gmail", "resend", "brevo", "other"] as const
export type Preset = (typeof PRESETS)[number]

export interface Smtp {
  preset: Preset
  host: string
  port: number
  security: Security
  user: string
}

export interface KindSetting {
  on: boolean
  /** Null while the shop uses the text that comes with the platform */
  subject: string | null
  body: string | null
}

/** What an admin edits */
export interface EmailSettings {
  enabled: boolean
  smtp: Smtp
  from_name: string
  from_address: string
  reply_to: string
  /** Where news for the shop itself goes. Empty: the contact address of the shop */
  shop_address: string
  /** Where links to the store go. Empty: worked out from STORE_CORS */
  store_url: string
  reminder_hours: number
  kinds: Record<Kind, KindSetting>
}

/** When each kind was last switched on. What happened before that is never mailed */
export interface Since {
  all: string | null
  kinds: Partial<Record<Kind, string>>
}

export const DEFAULT_SMTP: Smtp = { preset: "gmail", host: "smtp.gmail.com", port: 465, security: "tls", user: "" }

const isOf = <T extends string>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v)
const record = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const text = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback)
const textOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null)

export function readSettings(value: Record<string, unknown> | null | undefined): EmailSettings {
  const v = value ?? {}
  const smtp = record(v.smtp)
  const kinds = record(v.kinds)
  return {
    enabled: v.enabled === true,
    smtp: {
      preset: isOf(PRESETS, smtp.preset) ? smtp.preset : DEFAULT_SMTP.preset,
      host: text(smtp.host, DEFAULT_SMTP.host),
      port: typeof smtp.port === "number" ? smtp.port : DEFAULT_SMTP.port,
      security: isOf(SECURITIES, smtp.security) ? smtp.security : DEFAULT_SMTP.security,
      user: text(smtp.user),
    },
    from_name: text(v.from_name), from_address: text(v.from_address), reply_to: text(v.reply_to),
    shop_address: text(v.shop_address), store_url: text(v.store_url),
    reminder_hours: typeof v.reminder_hours === "number" ? v.reminder_hours : 24,
    kinds: Object.fromEntries(KINDS.map((kind) => {
      const k = record(kinds[kind])
      return [kind, { on: typeof k.on === "boolean" ? k.on : KIND_INFO[kind].on, subject: textOrNull(k.subject), body: textOrNull(k.body) }]
    })) as Record<Kind, KindSetting>,
  }
}

export function readSince(value: Record<string, unknown> | null | undefined): Since {
  const since = record(value?.since)
  const kinds = record(since.kinds)
  return {
    all: typeof since.all === "string" ? since.all : null,
    kinds: Object.fromEntries(KINDS.flatMap((k) => (typeof kinds[k] === "string" ? [[k, kinds[k]]] : []))) as Since["kinds"],
  }
}

/** Switching on starts the clock; saving something else leaves it alone */
export function nextSince(before: EmailSettings, since: Since, after: EmailSettings, now = new Date()): Since {
  const at = now.toISOString()
  const turnedOn = KINDS.filter((k) => after.kinds[k].on && !before.kinds[k].on)
  return {
    all: after.enabled && !before.enabled ? at : since.all,
    kinds: { ...since.kinds, ...Object.fromEntries(turnedOn.map((k) => [k, at])) },
  }
}

/** Nothing older than this is mailed any more, whatever kept it waiting */
export const MAX_AGE_MS = 3 * 24 * 3600_000

/** Events of this kind count from here on. Null while it is switched off */
export function countsFrom(settings: EmailSettings, since: Since, kind: Kind): number | null {
  if (!settings.enabled || !since.all || !settings.kinds[kind].on) return null
  return Math.max(Date.parse(since.all), Date.parse(since.kinds[kind] ?? since.all))
}

export const subjectOf = (settings: EmailSettings, kind: Kind): string => settings.kinds[kind].subject ?? KIND_INFO[kind].subject
export const bodyOf = (settings: EmailSettings, kind: Kind): string => settings.kinds[kind].body ?? KIND_INFO[kind].body
