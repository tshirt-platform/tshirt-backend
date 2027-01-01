import { hrefOf } from "./href"
import { bracketsOf, endAfter, endsOf, isLetter, isSpace, work, type Ends } from "./marks"

// The same file is in tshirt-store (src/lib/markdown) and tshirt-backend (src/lib/site/markdown). Change both, and the
// hashes in fixture.json next to each one's tests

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

/** The text being read, with what was found out about the whole of it */
interface Reading {
  text: string
  depth: number
  /** Inside the words of a link, where another link cannot be */
  linked: boolean
  brackets?: Map<number, number>
  ends?: Ends
  lastTick?: number
}

const text = (words: string): Inline[] => [{ type: "text", text: words }]

/** What is between the brackets of a link: an address, which may stand in <>, and then a title, which is shown nowhere */
function addressIn(target: string): string | null {
  const inside = target.trim()
  const angled = /^<([^<>\n]*)>/.exec(inside)
  const address = angled ? angled[1] : (/^\S*/.exec(inside)?.[0] ?? "")
  const title = inside.slice(angled ? angled[0].length : address.length).trimStart()
  return title === "" || /^["'(]/.test(title) ? hrefOf(address.trim()) : null
}

/** [words](address) or ![words](address). An address that is not allowed leaves only the words */
function linkAt(on: Reading, at: number, picture: boolean): Found | null {
  on.brackets ??= bracketsOf(on.text)
  const open = picture ? at + 1 : at
  const close = on.brackets.get(open)
  if (close === undefined || on.text[close + 1] !== "(") return null
  const end = on.brackets.get(close + 1)
  if (end === undefined) return null
  const words = on.text.slice(open + 1, close)
  const href = addressIn(on.text.slice(close + 2, end))
  if (picture) return { end: end + 1, nodes: href && !/^(mailto|tel):/i.test(href) ? [{ type: "image", src: href, alt: words }] : text(words) }
  const link = href !== null && !on.linked
  const children = parseInline(words, on.depth + 1, on.linked || link)
  return { end: end + 1, nodes: link ? [{ type: "link", href, children }] : children }
}

const MARKS = [["**", "strong"], ["__", "strong"], ["~~", "strike"], ["*", "em"], ["_", "em"]] as const

function markedAt(on: Reading, at: number): Found | null {
  for (const [mark, type] of MARKS) {
    if (!on.text.startsWith(mark, at)) continue
    const from = at + mark.length
    // snake_case is a word, and a star before a space is only a star
    if (isSpace(on.text[from]) || (mark[0] === "_" && isLetter(on.text[at - 1]))) continue
    on.ends ??= endsOf(on.text)
    const to = endAfter(on.ends, mark, from + 1)
    if (to < 0) continue
    return { end: to + mark.length, nodes: [{ type, children: parseInline(on.text.slice(from, to), on.depth + 1, on.linked) }] }
  }
  return null
}

const LONGEST_ADDRESS = 2000

function addressAt(on: Reading, at: number): Found | null {
  const ahead = on.text.slice(at, at + LONGEST_ADDRESS)
  const linked = (href: string): Inline[] => (on.linked ? text(href) : [{ type: "link", href, children: text(href) }])
  const angled = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i.exec(ahead)
  if (angled) return { end: at + angled[0].length, nodes: linked(angled[1]) }
  if (isLetter(on.text[at - 1])) return null
  // The full stop after an address ends the sentence, not the address
  const bare = /^https?:\/\/[^\s<>]*[^\s<>.,;:!?)"'\]]/i.exec(ahead)
  return bare && { end: at + bare[0].length, nodes: linked(bare[0]) }
}

function codeAt(on: Reading, at: number): Found | null {
  on.lastTick ??= on.text.lastIndexOf("`")
  if (at >= on.lastTick) return null
  const to = on.text.indexOf("`", at + 1)
  return to > at + 1 ? { end: to + 1, nodes: [{ type: "code", text: on.text.slice(at + 1, to) }] } : null
}

function foundAt(on: Reading, at: number): Found | null {
  switch (on.text[at]) {
    case "\n":
      return { end: at + 1, nodes: [{ type: "break" }] }
    case "`":
      return codeAt(on, at)
    case "!":
      return on.text[at + 1] === "[" ? linkAt(on, at, true) : null
    case "[":
      return linkAt(on, at, false)
    case "*":
    case "_":
    case "~":
      return markedAt(on, at)
    case "<":
    case "h":
    case "H":
      return addressAt(on, at)
    default:
      return null
  }
}

const DEEPEST = 8

/** The words of one block. HTML has no meaning here: it stays the text it is */
export function parseInline(source: string, depth = 0, linked = false): Inline[] {
  if (depth > DEEPEST) return text(source)
  const on: Reading = { text: source, depth, linked }
  const out: Inline[] = []
  let plain = ""
  const flush = () => {
    if (plain) out.push({ type: "text", text: plain })
    plain = ""
  }
  for (let at = 0; at < source.length; ) {
    work.steps++
    if (source[at] === "\\" && /[!-/:-@[-`{-~]/.test(source[at + 1] ?? "")) {
      plain += source[at + 1]
      at += 2
      continue
    }
    const found = foundAt(on, at)
    if (found) {
      flush()
      for (const node of found.nodes) out.push(node)
      at = found.end
    } else plain += source[at++]
  }
  flush()
  return out
}
