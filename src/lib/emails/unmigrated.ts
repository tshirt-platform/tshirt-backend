const MISSING_TABLE = "42P01"
const MISSING_COLUMN = "42703"

/** Whether the database is older than this server. Medusa wraps some errors, which then only keep the words */
export function isUnmigrated(e: unknown): boolean {
  const { code, message } = (e ?? {}) as { code?: unknown; message?: unknown }
  return code === MISSING_TABLE || code === MISSING_COLUMN
    || (typeof message === "string" && /(relation|column) "?[\w.]+"?( of relation "?\w+"?)? does not exist/.test(message))
}

let said = false

/** Once is enough: the job asks again every minute */
export function sayUnmigrated(): void {
  if (!said) console.error("[emails] The database lacks a table or column of this version, so no emails are sent. Run `npx medusa db:migrate`")
  said = true
}

/** It works again, so the next time is news */
export const migrated = (): void => void (said = false)
