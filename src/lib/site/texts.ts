import { hasBroken } from "./characters"

/** One text of the store's interface as the store describes it */
export interface CatalogText {
  key: string
  text: string
  place: string
  hint?: string
}

export const MAX_TEXT = 2000

/** The names in braces a text has filled in, such as `count` in "Giỏ hàng ({count})" */
export const placeholdersOf = (text: string): string[] => [...new Set([...text.matchAll(/\{([\w.]+)\}/g)].map((m) => m[1]))]

/** Why this wording cannot take the place of the default, or null */
export function overrideProblem(text: string, original: string): string | null {
  if (!text.trim()) return "Chữ không được để trống."
  if (text.length > MAX_TEXT) return `Chữ dài tối đa ${MAX_TEXT} ký tự.`
  if (hasBroken(text)) return "Chữ có ký tự lạ. Hãy gõ lại thay vì dán vào."
  const known = placeholdersOf(original)
  const unknown = placeholdersOf(text).filter((p) => !known.includes(p))
  if (unknown.length === 0) return null
  const list = (names: string[]) => names.map((n) => `{${n}}`).join(", ")
  return known.length > 0 ? `Không có chỗ điền ${list(unknown)}. Chữ này chỉ có ${list(known)}.` : `Không có chỗ điền ${list(unknown)}. Chữ này không có chỗ điền nào.`
}

/** Allowed, but worth a word: the customer will then miss what the store wanted to say here */
export const missingPlaceholders = (text: string, original: string): string[] => placeholdersOf(original).filter((p) => !placeholdersOf(text).includes(p))
