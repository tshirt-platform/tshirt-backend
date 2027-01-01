import { escapeHtml } from "../../modules/print-order/html"
import type { ShopBrand } from "../shop-brand"
import { logoOf } from "./addresses"
import type { Look } from "./markdown"

const HEX = /^#[0-9a-f]{6}$/i
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}
const mix = (a: string, b: string, share: number): string =>
  `#${channels(a).map((c, i) => Math.round(c * (1 - share) + channels(b)[i] * share).toString(16).padStart(2, "0")).join("")}`

/** Text stays readable whatever colours the shop picked */
export function lookOf({ colors }: ShopBrand): Look & { page: string } {
  const safe = (c: string, fallback: string) => (HEX.test(c) ? c : fallback)
  const chosen = safe(colors.ink, "#111111")
  const ink = contrast(chosen, "#ffffff") >= 4.5 ? chosen : "#111111"
  const button = safe(colors.accent, ink)
  return {
    ink, button, page: safe(colors.background, "#f4f4f4"), muted: mix(ink, "#ffffff", 0.25), line: mix(ink, "#ffffff", 0.82),
    buttonText: contrast(button, "#ffffff") >= contrast(button, ink) ? "#ffffff" : ink,
  }
}

const contactLines = ({ contact }: ShopBrand): string[] => [
  [contact.phone && `Điện thoại ${contact.phone}`, contact.zalo && contact.zalo !== contact.phone && `Zalo ${contact.zalo}`, contact.email].filter(Boolean).join(" · "),
  contact.address,
].filter(Boolean)

const FONT = "font-family:Arial,Helvetica,sans-serif"

/** Tables and inline styles, because mail programs drop almost everything else */
export function layoutHtml(brand: ShopBrand, store: string, subject: string, content: string): string {
  const look = lookOf(brand)
  const logo = logoOf(brand.logo_url, store)
  const name = escapeHtml(brand.name)
  const head = logo
    ? `<img src="${escapeHtml(logo)}" alt="${name}" height="44" style="display:block;height:44px;max-width:240px;border:0;color:${look.ink};font-size:22px;font-weight:bold">`
    : `<span style="font-size:22px;line-height:1.2;font-weight:bold;color:${look.ink}">${name}</span>`
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${look.page};-webkit-text-size-adjust:100%">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${look.page}">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;${FONT};color:${look.ink};text-align:left">
<tr><td style="padding:0 4px 16px">${head}</td></tr>
<tr><td style="background:#ffffff;border:2px solid ${look.ink};padding:24px 20px 8px;word-break:break-word;overflow-wrap:anywhere">
${content}
</td></tr>
<tr><td style="padding:16px 4px;font-size:14px;line-height:1.5;color:${look.muted}">
<strong>${name}</strong>${contactLines(brand).map((l) => `<br>${escapeHtml(l)}`).join("")}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

export const layoutText = (brand: ShopBrand, content: string): string =>
  `${content}\n\n--\n${[brand.name, ...contactLines(brand)].join("\n")}\n`
