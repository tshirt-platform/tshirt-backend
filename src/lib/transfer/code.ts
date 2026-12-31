import { randomInt } from "node:crypto"

// Without 0 O 1 I L, which a customer typing the memo by hand would mix up
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
/** 31^10 possibilities: nobody finds somebody else's code by trying */
export const SUFFIX_LENGTH = 10
const PREFIX_MIN = 2
const PREFIX_MAX = 5
const SUFFIX = new RegExp(`^[${ALPHABET}]{${SUFFIX_LENGTH}}$`)

/** What SePay accepts as a prefix, letters only so that it never runs into the digits a bank puts in front */
export const PREFIX_PATTERN = /^[A-Z]{2,5}$/

export function newCode(prefix: string): string {
  let suffix = ""
  for (let i = 0; i < SUFFIX_LENGTH; i++) suffix += ALPHABET[randomInt(ALPHABET.length)]
  return prefix + suffix
}

/** Banks change the case, put text around the code, and drop or insert spaces and dots */
export const compact = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "")

/**
 * Every piece of the text that has the shape of a payment code, whatever its prefix, so codes made
 * before the shop changed the prefix are still found. The caller looks up which of them exist.
 */
export function codeCandidates(text: string | null | undefined): string[] {
  const s = compact((text ?? "").slice(0, 1000))
  const found = new Set<string>()
  for (let at = 0; at < s.length; at++) {
    for (let p = PREFIX_MIN; p <= PREFIX_MAX; p++) {
      const prefix = s.slice(at, at + p)
      const suffix = s.slice(at + p, at + p + SUFFIX_LENGTH)
      if (PREFIX_PATTERN.test(prefix) && SUFFIX.test(suffix)) found.add(prefix + suffix)
    }
  }
  return [...found]
}

/** The words some banks insist on (VietinBank's SEVQR, TKP and a number) go in front of the code */
export const memoOf = (code: string, words: string): string => [words.trim(), code].filter(Boolean).join(" ")
