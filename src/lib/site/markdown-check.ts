import { isSiteFileUrl } from "./file-names"
import { isHttps, isTextHref } from "./links"

const TARGET = String.raw`\(\s*(<[^>\n]*>|[^\s)]*)`
const LINK = new RegExp(String.raw`\]${TARGET}`, "g")
const PICTURE = new RegExp(String.raw`!\[[^\]]*\]${TARGET}`, "g")
const REFERENCE = /^[ >]{0,8}\[[^\]\n]+\]:\s*(<[^>\n]*>|\S+)/gm
/** Anything with a scheme between < and >. Of these only a plain address, without spaces, would become a link */
const AUTOMATIC = /<([a-z][a-z0-9+.-]*:[^>\s]*)>/gi

const targets = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].map((m) => m[1].replace(/^<|>$/g, ""))
const short = (href: string) => (href.length > 60 ? `${href.slice(0, 60)}…` : href)

/**
 * What keeps a text from being shown to customers, or null. The store only draws safe links too; refusing them
 * here tells the person who writes the text, and holds for whatever reads it later.
 */
export function markdownProblem(text: string): string | null {
  for (const href of targets(text, PICTURE)) {
    if (!isSiteFileUrl(href) && !isHttps(href)) return `Ảnh “${short(href)}” không dùng được. Hãy tải ảnh lên bằng nút chèn ảnh.`
  }
  for (const href of [...targets(text, LINK), ...targets(text, REFERENCE), ...targets(text, AUTOMATIC)]) {
    if (href === "") return "Có một link chưa điền địa chỉ."
    if (!isTextHref(href)) return `Link “${short(href)}” không dùng được. Link phải bắt đầu bằng https://, mailto:, tel: hoặc / (một trang trong cửa hàng).`
  }
  return null
}
