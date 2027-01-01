// The same file is in tshirt-store (src/lib/markdown) and tshirt-backend (src/lib/site/markdown). Change both, and the
// hashes in fixture.json next to each one's tests

/** Steps taken so far. Tests read it: it has to grow with the text, not with its square */
export const work = { steps: 0 }

const SPACE = /\s/
const LETTER = /[\p{L}\p{N}]/u
export const isSpace = (char: string | undefined): boolean => char === undefined || SPACE.test(char)
export const isLetter = (char: string | undefined): boolean => char !== undefined && LETTER.test(char)

const OPEN: Record<string, string> = { "]": "[", ")": "(" }

/** Where each "[" and "(" is closed. One pass, for looking ahead from each of them takes forever in a text full of them */
export function bracketsOf(text: string): Map<number, number> {
  const closedAt = new Map<number, number>()
  const open: Record<string, number[]> = { "[": [], "(": [] }
  for (let i = 0; i < text.length; i++) {
    work.steps++
    const char = text[i]
    if (char === "\\") i++
    else if (char === "[" || char === "(") open[char].push(i)
    else if (char === "]" || char === ")") {
      const from = open[OPEN[char]].pop()
      if (from !== undefined) closedAt.set(from, i)
    }
  }
  return closedAt
}

/** Where emphasis can end, for each mark in the order of the text */
export type Ends = Record<string, { at: number[]; next: number }>

/**
 * A run of stars right after a word ends emphasis. Its last two end "**" and its last one "*", so that in "***both***"
 * the inner one ends first. Two stars never end a "*", and an underscore inside a word (snake_case) ends nothing.
 */
export function endsOf(text: string): Ends {
  const ends: Ends = {}
  const add = (mark: string, at: number) => (ends[mark] ??= { at: [], next: 0 }).at.push(at)
  for (let i = 0; i < text.length; i++) {
    work.steps++
    const char = text[i]
    if (char === "\\") i++
    if (char !== "*" && char !== "_" && char !== "~") continue
    const from = i
    while (text[i + 1] === char) {
      work.steps++
      i++
    }
    const length = i + 1 - from
    if (isSpace(text[from - 1]) || (char === "_" && isLetter(text[i + 1]))) continue
    if (length >= 2) add(char + char, i - 1)
    if (char !== "~" && length !== 2) add(char, i)
  }
  return ends
}

/** The first place at or after `from` where the mark can end, or -1. To be asked from left to right */
export function endAfter(ends: Ends, mark: string, from: number): number {
  const places = ends[mark]
  if (!places) return -1
  while (places.next < places.at.length && places.at[places.next] < from) {
    work.steps++
    places.next++
  }
  return places.at[places.next] ?? -1
}
