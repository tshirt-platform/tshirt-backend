import { parseInline, type Inline } from "./inline"
import { work } from "./marks"

// The same file is in tshirt-store (src/lib/markdown) and tshirt-backend (src/lib/site/markdown). Change both, and the
// hashes in fixture.json next to each one's tests

export type Block =
  | { type: "heading"; level: number; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; start: number; items: Block[][] }
  | { type: "quote"; children: Block[] }
  | { type: "code"; text: string }
  /** A row has the cells that were written, which may be fewer than the head has */
  | { type: "table"; head: Inline[][]; rows: Inline[][][] }
  | { type: "rule" }

const HEADING = /^ {0,3}(#{1,6})\s+(\S.*)?$/
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/
const QUOTE = /^ {0,3}> ?/
const FENCE = /^ {0,3}(```|~~~)/
const ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])( +|$)/

/** Signs after the words close a heading; those of "C#" belong to it */
function headingWords(text: string): string {
  const words = text.trimEnd()
  let end = words.length
  while (words[end - 1] === "#") end--
  return end === 0 || /\s/.test(words[end - 1]) ? words.slice(0, end).trimEnd() : words
}

const cells = (line: string): string[] =>
  line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"))

const isDivider = (line: string): boolean => /^[\s|:-]*$/.test(line) && line.includes("-") && cells(line).every((c) => /^:?-+:?$/.test(c))
const isTable = (lines: string[], i: number): boolean => lines[i].includes("|") && isDivider(lines[i + 1] ?? "")
const startsBlock = (lines: string[], i: number): boolean =>
  [HEADING, RULE, QUOTE, FENCE, ITEM].some((r) => r.test(lines[i])) || isTable(lines, i)

interface Taken {
  block: Block
  next: number
}

/** A list with all its items: what is indented as far as an item's words belongs to it */
function listAt(lines: string[], from: number, depth: number): Taken {
  const first = ITEM.exec(lines[from])?.[2] ?? "-"
  const ordered = /\d/.test(first)
  const sameKind = (mark: string) => (ordered ? /\d/.test(mark) && mark.at(-1) === first.at(-1) : mark === first)
  const items: string[][] = []
  let i = from
  /** The first line from here on that is not empty, looked for once however many are empty */
  let filled = from
  const nextFilled = (at: number): string | undefined => {
    for (filled = Math.max(filled, at); filled < lines.length && !lines[filled].trim(); filled++) work.steps++
    return lines[filled]
  }
  while (i < lines.length) {
    const mark = ITEM.exec(lines[i])
    if (!mark || RULE.test(lines[i]) || !sameKind(mark[2])) break
    const indent = mark[1].length + mark[2].length + Math.max(1, Math.min(mark[3].length, 4))
    const item = [lines[i++].slice(indent)]
    for (; i < lines.length; i++) {
      const line = lines[i]
      const inside = line.search(/\S/)
      if (inside < 0) {
        // An empty line ends the list unless what follows still belongs to it
        const after = nextFilled(i)
        if (after === undefined || (after.search(/\S/) < Math.min(indent, 2) && !ITEM.test(after))) break
        item.push("")
      } else if (inside >= Math.min(indent, 2)) item.push(line.slice(Math.min(inside, indent)))
      else if (!startsBlock(lines, i) && lines[i - 1].trim()) item.push(line.trim())
      else break
    }
    items.push(item)
    while (i < lines.length && !lines[i].trim()) i++
  }
  return { block: { type: "list", ordered, start: ordered ? parseInt(first, 10) : 1, items: items.map((item) => parse(item, depth + 1)) }, next: i }
}

function blockAt(lines: string[], i: number, depth: number): Taken {
  const line = lines[i]
  const heading = HEADING.exec(line)
  if (heading) return { block: { type: "heading", level: heading[1].length, children: parseInline(headingWords(heading[2] ?? "")) }, next: i + 1 }
  if (RULE.test(line)) return { block: { type: "rule" }, next: i + 1 }
  const fence = FENCE.exec(line)?.[1]
  if (fence) {
    let to = i + 1
    while (to < lines.length && !lines[to].trim().startsWith(fence)) to++
    return { block: { type: "code", text: lines.slice(i + 1, to).join("\n") }, next: to + 1 }
  }
  if (isTable(lines, i)) {
    const head = cells(line)
    let to = i + 2
    while (to < lines.length && lines[to].trim() && lines[to].includes("|")) to++
    const rows = lines.slice(i + 2, to).map((l) => cells(l).slice(0, head.length).map((c) => parseInline(c)))
    return { block: { type: "table", head: head.map((c) => parseInline(c)), rows }, next: to }
  }
  if (QUOTE.test(line)) {
    let to = i
    while (to < lines.length && QUOTE.test(lines[to])) to++
    return { block: { type: "quote", children: parse(lines.slice(i, to).map((l) => l.replace(QUOTE, "")), depth + 1) }, next: to }
  }
  if (ITEM.test(line)) return listAt(lines, i, depth)
  let to = i + 1
  while (to < lines.length && lines[to].trim() && !startsBlock(lines, to)) to++
  // One line break is kept: people who write an address on three lines mean three lines
  return { block: { type: "paragraph", children: parseInline(lines.slice(i, to).map((l) => l.trim()).join("\n")) }, next: to }
}

const DEEPEST = 6

function parse(lines: string[], depth: number): Block[] {
  if (depth > DEEPEST) return [{ type: "paragraph", children: [{ type: "text", text: lines.join(" ") }] }]
  const blocks: Block[] = []
  for (let i = 0; i < lines.length; ) {
    if (!lines[i].trim()) i++
    else {
      const { block, next } = blockAt(lines, i, depth)
      blocks.push(block)
      i = next
    }
  }
  return blocks
}

/**
 * The part of markdown a shop needs for its pages: headings, paragraphs, lists, quotes, tables, pictures, links.
 * The result is data that React draws, never HTML, so nothing written in it can run.
 */
export const parseMarkdown = (source: string): Block[] => parse(source.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n"), 0)
