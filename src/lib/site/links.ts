/** A page of the store. Two slashes, or a slash and a backslash, would lead to another site */
const PATH = /^\/(?![/\\])[^\s\\<>"'`\p{Cc}]*$/u
const MAX = 500

function isWeb(href: string, schemes: readonly string[]): boolean {
  if (/[\s\\<>"'`\p{Cc}]/u.test(href) || !URL.canParse(href)) return false
  const url = new URL(href)
  return schemes.includes(url.protocol) && /^https?:\/\/[^/]/i.test(href) && !url.username && !url.password
}

export const isPath = (href: string): boolean => href.length <= MAX && PATH.test(href)
export const isHttps = (href: string): boolean => href.length <= MAX && isWeb(href, ["https:"])

/** What a menu or a button may lead to */
export const isSiteHref = (href: string): boolean => isPath(href) || isHttps(href)

/** What a link inside a text may lead to. Everything not named here is refused, however it is written */
export const isTextHref = (href: string): boolean =>
  isPath(href) ||
  (href.length <= MAX && isWeb(href, ["https:", "http:"])) ||
  /^mailto:[\w.+-]{1,64}@[\w-]+(\.[\w-]+)+$/i.test(href) ||
  /^tel:\+?[\d.-]{3,20}$/i.test(href)
