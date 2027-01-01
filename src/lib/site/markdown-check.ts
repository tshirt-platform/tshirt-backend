import { isSiteFileUrl } from "./file-names"
import { isHttps, isTextHref } from "./links"

// Bounded, and never past the next "<" or "![": a text full of half written links is read once and not once per link.
// What is longer than that is refused for its length
const TARGET = String.raw`\(\s*(<[^<>\n]{0,600}>|[^\s)]{0,600})`
const LINK = new RegExp(String.raw`\]${TARGET}`, "g")
const PICTURE = new RegExp(String.raw`!\[(?:(?!!\[)[^\]])*\]${TARGET}`, "g")
/** "[words][1]" and "[1]: address" further down: markdown elsewhere, but the store shows it as it was typed */
const REFERENCE = /^[ >]{0,8}\[[^\]\n]+\]:\s*(?:<|\/|#|[a-z][a-z0-9+.-]{0,30}:)/im
/** An address with a space in it. Only a title, in quotes, may follow the address */
const SPACED = /\]\(\s*[^\s)<]{1,600}[ \t]+(?!["'(\s)])/
/** Anything with a scheme between < and >. Of these only a plain address, without spaces, would become a link */
const AUTOMATIC = /<([a-z][a-z0-9+.-]*:[^<>\s]*)>/gi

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
  for (const href of [...targets(text, LINK), ...targets(text, AUTOMATIC)]) {
    if (href === "") return "Có một link chưa điền địa chỉ."
    if (!isTextHref(href)) return `Link “${short(href)}” không dùng được. Link phải bắt đầu bằng https://, mailto:, tel: hoặc / (một trang trong cửa hàng).`
  }
  if (REFERENCE.test(text)) return "Link viết kiểu [chữ][1] rồi ghi địa chỉ ở dưới không dùng được. Hãy viết [chữ](địa chỉ)."
  if (SPACED.test(text)) return "Có một link có khoảng trắng trong địa chỉ. Hãy thay mỗi khoảng trắng bằng %20."
  return null
}
