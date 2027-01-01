import { escapeHtml } from "../../modules/print-order/html"
import { IN_BRACES, isPlaceholder, LIST, type Placeholder } from "./placeholders"

/** A filled-in email. Values are put in after the markdown was read, so what a customer typed is never markup */
export interface Filled {
  values: Partial<Record<Placeholder, string>>
  /** Lines of {san_pham} */
  items: { title: string; detail: string }[]
}
export interface Look {
  ink: string
  muted: string
  line: string
  button: string
  buttonText: string
}
/** What a link that is only a path is added to */
type Origin = string | null

const fill = (text: string, { values }: Filled): string =>
  text.replace(IN_BRACES, (whole, name: string) => (isPlaceholder(name) ? (values[name] ?? "") : whole))

const SAFE = /^(https?:\/\/|mailto:|tel:)/i

/** Only addresses a mail program should open. Null for anything else, such as javascript: */
export function safeHref(target: string, filled: Filled, origin: Origin): string | null {
  const href = fill(target.trim(), filled)
  if (origin && /^\/(?!\/)/.test(href)) return origin + href
  return SAFE.test(href) && !/[\s"'<>\\]/.test(href) ? href : null
}

const TOKEN = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|(\{link_[a-z_]+\})/g
const BUTTON = /^\[([^\]\n]+)\]\(([^)\s]+)\)$/

function inline(text: string, filled: Filled, origin: Origin, look: Look | null): string {
  const plain = (t: string) => (look ? escapeHtml(fill(t, filled)) : fill(t, filled))
  const link = (label: string, target: string) => {
    const href = safeHref(target, filled, origin)
    if (!href) return label
    return look ? `<a href="${escapeHtml(href)}" style="color:${look.ink};text-decoration:underline">${label}</a>` : label === href ? href : `${label}: ${href}`
  }
  let out = ""
  let at = 0
  for (const m of text.matchAll(TOKEN)) {
    out += plain(text.slice(at, m.index))
    const [whole, label, target, bold, italic, bare] = m
    if (target) out += link(plain(label), target)
    else if (bare) out += link(plain(bare), bare)
    else if (bold) out += look ? `<strong>${plain(bold)}</strong>` : plain(bold)
    else out += look ? `<em>${plain(italic)}</em>` : plain(italic)
    at = m.index + whole.length
  }
  return out + plain(text.slice(at))
}

/** A line made of nothing but placeholders that came out empty says nothing, and neither does a link to nowhere */
function saysNothing(line: string, filled: Filled): boolean {
  const names = [...line.matchAll(IN_BRACES)].map((m) => m[1]).filter(isPlaceholder)
  if (names.length === 0) return false
  const empty = (name: Placeholder) => (name === LIST ? filled.items.length === 0 : !filled.values[name])
  const button = BUTTON.exec(line.trim())
  if (button) return [...button[2].matchAll(IN_BRACES)].some((m) => isPlaceholder(m[1]) && empty(m[1]))
  return names.every(empty) && line.replace(IN_BRACES, "").replace(/[\s*.,:]/g, "") === ""
}

type Lines = { kind: "text" | "list"; lines: string[] }
type Block = Lines | { kind: "heading" | "button" | "items"; text: string }

/** Headings, lists, paragraphs, a link alone on its line as a button, and {san_pham} alone as the list */
function blocksOf(source: string, filled: Filled): Block[] {
  const blocks: Block[] = []
  let open = null as Lines | null
  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim()
    if (line === "") open = null
    if (line === "" || saysNothing(line, filled)) continue
    const heading = /^#{1,3}\s+(.+)$/.exec(line)
    if (heading || BUTTON.test(line) || line === `{${LIST}}`) {
      blocks.push(heading ? { kind: "heading", text: heading[1] } : { kind: line === `{${LIST}}` ? "items" : "button", text: line })
      open = null
      continue
    }
    const item = /^[-*]\s+(.+)$/.exec(line)
    const kind = item ? "list" : "text"
    if (open?.kind !== kind) {
      open = { kind, lines: [] }
      blocks.push(open)
    }
    open.lines.push(item ? item[1] : line)
  }
  return blocks
}

export function toHtml(source: string, filled: Filled, origin: Origin, look: Look): string {
  const p = "margin:0 0 16px;font-size:16px;line-height:1.55"
  const say = (t: string) => inline(t, filled, origin, look)
  let buttons = 0
  return blocksOf(source, withList(filled)).map((b) => {
    if ("lines" in b) {
      if (b.kind === "text") return `<p style="${p}">${b.lines.map(say).join("<br>")}</p>`
      return `<ul style="${p};padding-left:22px">${b.lines.map((l) => `<li style="margin:0 0 6px">${say(l)}</li>`).join("")}</ul>`
    }
    if (b.kind === "heading") return `<h2 style="margin:8px 0 12px;font-size:20px;line-height:1.3">${say(b.text)}</h2>`
    if (b.kind === "items") return itemsHtml(filled, look)
    const [, label, target] = BUTTON.exec(b.text) as RegExpExecArray
    const href = safeHref(target, filled, origin)
    if (!href) return ""
    // The first is what the reader should do, the others are only offered
    buttons += 1
    const [fill, letters] = buttons === 1 ? [look.button, look.buttonText] : ["#ffffff", look.ink]
    const shape = `display:inline-block;background:${fill};color:${letters};border:2px solid ${buttons === 1 ? fill : look.ink};padding:10px 18px;border-radius:4px`
    return `<p style="margin:0 0 16px"><a href="${escapeHtml(href)}" style="${shape};font-size:16px;font-weight:bold;line-height:1.3;text-decoration:none">${say(label)}</a></p>`
  }).join("\n")
}

function itemsHtml({ items }: Filled, look: Look): string {
  const rows = items.map(({ title, detail }) =>
    `<tr><td style="padding:10px 0;border-top:1px solid ${look.line};font-size:16px;line-height:1.4">${escapeHtml(title)}<br><span style="color:${look.muted};font-size:14px">${escapeHtml(detail)}</span></td></tr>`
  ).join("")
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border-bottom:1px solid ${look.line}">${rows}</table>`
}

/** Inside a sentence the list is written out in one line */
const withList = (filled: Filled): Filled => ({
  ...filled, values: { ...filled.values, [LIST]: filled.items.map((i) => `${i.title} (${i.detail})`).join("; ") },
})

/** The same email for mail programs that show no HTML */
export function toText(source: string, filled: Filled, origin: Origin): string {
  const say = (t: string) => inline(t, filled, origin, null)
  return blocksOf(source, withList(filled)).map((b) => {
    if (b.kind === "items") return filled.items.map((i) => `- ${i.title} (${i.detail})`).join("\n")
    if ("lines" in b) return b.lines.map((l) => (b.kind === "list" ? `- ${say(l)}` : say(l))).join("\n")
    return say(b.text)
  }).join("\n\n")
}

/** One line without control characters, whatever a name holds: a line break would start a new header */
export const toSubject = (source: string, filled: Filled): string =>
  fill(source, filled).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200)
