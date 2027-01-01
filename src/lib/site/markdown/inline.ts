import { isSiteFileUrl } from "../file-names"
import { isTextHref } from "../links"

// A copy of src/lib/markdown in tshirt-store, so that the preview in the admin shows what customers will see. Change both

const safeHref = (href: string): string | null => (isTextHref(href) || isSiteFileUrl(href) ? href : null)

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong" | "em" | "strike"; children: Inline[] }
  | { type: "code"; text: string }
  | { type: "link"; href: string; children: Inline[] }
  | { type: "image"; src: string; alt: string }
  | { type: "break" }

interface Found {
  end: number
  nodes: Inline[]
}

/** The place of the bracket that closes the one at `open`; -1 when there is none */
function closing(text: string, open: number, [left, right]: string): number {
  for (let i = open, depth = 0; i < text.length; i++) {
    if (text[i] === "\\") i++
    else if (text[i] === left) depth++
    else if (text[i] === right && --depth === 0) return i
  }
  return -1
}

/** [words](address) or ![words](address). An address that is not allowed leaves only the words */
function linkAt(text: string, at: number, picture: boolean, depth: number): Found | null {
  const open = picture ? at + 1 : at
  const close = closing(text, open, "[]")
  if (close < 0 || text[close + 1] !== "(") return null
  const end = closing(text, close + 1, "()")
  if (end < 0) return null
  const words = text.slice(open + 1, close)
  // What may follow the address is its title, which is shown nowhere
  const href = safeHref(text.slice(close + 2, end).trim().split(/\s+["'(]/)[0])
  if (picture) return { end: end + 1, nodes: href && !/^(mailto|tel):/i.test(href) ? [{ type: "image", src: href, alt: words }] : [{ type: "text", text: words }] }
  const children = parseInline(words, depth + 1)
  return { end: end + 1, nodes: href ? [{ type: "link", href, children }] : children }
}

const MARKS = [["**", "strong"], ["__", "strong"], ["~~", "strike"], ["*", "em"], ["_", "em"]] as const
const LETTER = /[\p{L}\p{N}]/u

function markedAt(text: string, at: number, depth: number): Found | null {
  for (const [mark, type] of MARKS) {
    if (!text.startsWith(mark, at)) continue
    const from = at + mark.length
    // snake_case is a word, and a star before a space is only a star
    if (!text[from] || /\s/.test(text[from]) || (mark[0] === "_" && LETTER.test(text[at - 1] ?? ""))) continue
    let to = text.indexOf(mark, from + 1)
    // "*a **b***": a single mark does not end on half of a double one
    while (to > 0 && (/\s/.test(text[to - 1]) || (mark.length === 1 && text[to + 1] === mark && text[to + 2] !== mark) || (mark.length === 1 && text[to - 1] === mark))) to = text.indexOf(mark, to + 1)
    if (to < 0 || (mark[0] === "_" && LETTER.test(text[to + mark.length] ?? ""))) continue
    return { end: to + mark.length, nodes: [{ type, children: parseInline(text.slice(from, to), depth + 1) }] }
  }
  return null
}

function addressAt(text: string, at: number): Found | null {
  const angled = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i.exec(text.slice(at, at + 2000))
  if (angled) return { end: at + angled[0].length, nodes: [{ type: "link", href: angled[1], children: [{ type: "text", text: angled[1] }] }] }
  if (LETTER.test(text[at - 1] ?? "")) return null
  // The full stop after an address ends the sentence, not the address
  const bare = /^https?:\/\/[^\s<>]*[^\s<>.,;:!?)"'\]]/i.exec(text.slice(at, at + 2000))
  return bare && { end: at + bare[0].length, nodes: [{ type: "link", href: bare[0], children: [{ type: "text", text: bare[0] }] }] }
}

const DEEPEST = 8

/** The words of one block. HTML has no meaning here: it stays the text it is */
export function parseInline(text: string, depth = 0): Inline[] {
  if (depth > DEEPEST) return [{ type: "text", text }]
  const out: Inline[] = []
  let plain = ""
  const flush = () => {
    if (plain) out.push({ type: "text", text: plain })
    plain = ""
  }
  for (let at = 0; at < text.length; ) {
    const char = text[at]
    let found: Found | null = null
    if (char === "\\" && /[!-/:-@[-`{-~]/.test(text[at + 1] ?? "")) {
      plain += text[at + 1]
      at += 2
      continue
    }
    if (char === "\n") found = { end: at + 1, nodes: [{ type: "break" }] }
    else if (char === "`") {
      const to = text.indexOf("`", at + 1)
      found = to > at + 1 ? { end: to + 1, nodes: [{ type: "code", text: text.slice(at + 1, to) }] } : null
    } else if (char === "!" && text[at + 1] === "[") found = linkAt(text, at, true, depth)
    else if (char === "[") found = linkAt(text, at, false, depth)
    else if (char === "*" || char === "_" || char === "~") found = markedAt(text, at, depth)
    else if (char === "<" || char === "h" || char === "H") found = addressAt(text, at)
    if (found) {
      flush()
      out.push(...found.nodes)
      at = found.end
    } else {
      plain += char
      at++
    }
  }
  flush()
  return out
}
