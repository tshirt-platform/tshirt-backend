import { cm, escapeHtml } from "../../modules/print-order/html"
import { groupTitle, wearerText } from "../../modules/print-order/group-words"
import type { PrintSpec } from "../../modules/print-order/print-spec"
import { SHEET_CSS, TAG_CSS } from "./sheet-style"
import type { BoardItem, BoardOrder } from "./view"

/** What came out of one print file: its work order in data, and a small picture to tell the pieces apart by */
export interface PrintedSide {
  spec: PrintSpec
  picture: string | null
}
/** By the id of the first job printed from the file */
export type Prints = ReadonlyMap<string, PrintedSide>

const SIDE = { front: "Trước", back: "Sau" } as const

/** One line of the order that is still made, with its printed sides */
interface Piece {
  item: BoardItem
  sides: PrintedSide[]
}

export function piecesOf(order: BoardOrder, prints: Prints): Piece[] {
  return order.items.flatMap((item): Piece[] => {
    const jobs = order.jobs.filter((j) => j.order_item_id === item.id && j.status !== "cancelled")
    const sides = jobs.flatMap((j) => prints.get(j.same_as) ?? [])
    return item.quantity > 0 && sides.length > 0 ? [{ item, sides }] : []
  })
}

/**
 * Lines that were never given a print job, because they have no design. Those whose job was cancelled are left out on
 * purpose. Jobs from before lines were recorded could be of any line, so nothing can be said about such an order.
 */
export function neverPrinted(order: BoardOrder): BoardItem[] {
  if (order.jobs.some((j) => j.order_item_id === null)) return []
  return order.items.filter((item) => item.quantity > 0 && !order.jobs.some((j) => j.order_item_id === item.id))
}

/** Pieces of a group together, in their places; those ordered by themselves at the end */
export function sections(pieces: Piece[]): { title: string; pieces: Piece[] }[] {
  const groups = new Map<string, Piece[]>()
  for (const p of pieces) groups.set(p.item.group?.id ?? "", [...(groups.get(p.item.group?.id ?? "") ?? []), p])
  const alone = groups.get("") ?? []
  groups.delete("")
  const own = [...groups.values()]
    .map((list) => list.sort((a, b) => (a.item.group?.no ?? 0) - (b.item.group?.no ?? 0)))
    .sort((a, b) => (a[0].item.group?.group_no ?? 0) - (b[0].item.group?.group_no ?? 0))
    .map((list) => ({ title: list[0].item.group ? groupTitle(list[0].item.group) : "", pieces: list }))
  return alone.length > 0 ? [...own, { title: own.length > 0 ? "Món lẻ" : "Các món", pieces: alone }] : own
}

const count = (pieces: Piece[]): number => pieces.reduce((n, p) => n + p.item.quantity, 0)
const who = ({ group }: BoardItem): string => (group ? wearerText(group) : "")

/** What to take off the shelf: "Áo thun, Trắng: S ×2 · L ×1" */
export function clothList(pieces: Piece[]): string[] {
  const cloth = new Map<string, Map<string, number>>()
  for (const { item } of pieces) {
    const key = `${item.title}, ${item.color ?? "chưa rõ màu"}`
    const sizes = cloth.get(key) ?? new Map<string, number>()
    const size = item.size ?? "chưa rõ size"
    cloth.set(key, sizes.set(size, (sizes.get(size) ?? 0) + item.quantity))
  }
  return [...cloth].map(([key, sizes]) => `${key}: ${[...sizes].map(([size, n]) => `${size} ×${n}`).join(" · ")}`)
}

function printText({ spec }: PrintedSide): string {
  const [print] = spec.prints
  const size = print.print_size_mm ? `${cm(print.print_size_mm.width)} × ${cm(print.print_size_mm.height)}` : "chưa đo được"
  const top = print.placement?.below_collar_mm ?? null
  return `<b>${SIDE[print.side]}</b> ${size}${top === null ? "" : `, cách cổ <b>${cm(top)}</b>`}${spec.warnings.length > 0 ? ' <span class="look">⚠ xem phiếu</span>' : ""}`
}

const picture = (src: string | null): string => (src ? `<img alt="" src="${escapeHtml(src)}">` : "")

const row = ({ item, sides }: Piece, i: number): string => `<tr>
<td class="no">${item.group?.no ?? i + 1}</td><td class="pics">${sides.map((s) => picture(s.picture)).join("")}</td>
<td><b>${escapeHtml(who(item) || item.title)}</b>${who(item) ? `<div>${escapeHtml(item.title)}</div>` : ""}</td>
<td><b>${escapeHtml(item.size ?? "?")}</b><div>${escapeHtml(item.color ?? "")}</div></td><td class="no">${item.quantity}</td>
<td>${sides.map((s) => `<div>${printText(s)}</div>`).join("")}</td><td class="tick"></td><td class="tick"></td><td class="tick"></td></tr>`

/** One sheet for the whole order: what to take, what goes where, and boxes to tick until every piece is packed */
export function summaryHtml(order: BoardOrder, prints: Prints): string {
  const pieces = piecesOf(order, prints)
  const stop = order.status === "waiting_payment" ? "CHƯA NHẬN TIỀN" : order.status === "cancelled" ? "ĐƠN ĐÃ HUỶ" : ""
  const missing = neverPrinted(order).map((i) => escapeHtml(`${i.title} ×${i.quantity}`)).join(", ")
  const body = sections(pieces).map(({ title, pieces: list }) => `<section><h2>${escapeHtml(title)} · ${count(list)} cái</h2>
<div class="take"><b>Lấy phôi</b>${clothList(list).map((line) => `<div>${escapeHtml(line)}</div>`).join("")}</div>
<table><thead><tr><th>Số</th><th>Hình</th><th>Của ai</th><th>Size</th><th>SL</th><th>Cỡ hình và vị trí</th><th>In</th><th>Ép</th><th>Gói</th></tr></thead>
<tbody>${list.map(row).join("\n")}</tbody></table></section>`).join("\n")
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>Bảng tổng đơn ${order.display_id}</title><style>${SHEET_CSS}</style></head><body><main>
<header><h1>Đơn ${order.display_id} · ${count(pieces)} cái</h1><div>Đếm đủ ${count(pieces)} túi mới dán thùng</div></header>${stop ? `<div class="stop">${stop}</div>` : ""}
${missing ? `<div class="stop">CHƯA ĐỦ ĐƠN: ${missing} không có lệnh in. Hỏi khách trước khi giao</div>` : ""}
${body}</main></body></html>
`
}

/** More tags than this are a mistake in the order, not a print run to cut by hand */
const MOST_TAGS = 2000

/** A tag for every single piece, to go on its bag */
export function tagsHtml(order: BoardOrder, prints: Prints): string {
  const pieces = sections(piecesOf(order, prints)).flatMap((s) => s.pieces)
  const total = count(pieces)
  let n = 0
  const tags = pieces.flatMap(({ item, sides }) => Array.from({ length: Math.min(item.quantity, MOST_TAGS) }, () => {
    n += 1
    const place = item.group ? `N${item.group.group_no}-${item.group.no}` : String(n)
    return `<div class="tag">${picture(sides[0].picture)}<div class="words"><div class="top"><b>${place}</b><span>Đơn ${order.display_id}</span></div>
<strong>${escapeHtml(who(item) || item.title)}</strong><div>Size <b>${escapeHtml(item.size ?? "?")}</b> · ${escapeHtml(item.color ?? "")}</div><small>Túi ${n}/${total}</small></div></div>`
  })).slice(0, MOST_TAGS)
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>Tem đơn ${order.display_id}</title><style>${TAG_CSS}</style></head><body><main>${tags.join("\n")}</main></body></html>
`
}

/** Names come from customers, and a spreadsheet runs what starts like a formula */
function cell(value: string | number | null): string {
  const text = String(value ?? "")
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** With a mark at the start, without which Excel takes the accents apart */
export function listCsv(order: BoardOrder, prints: Prints): string {
  const head = ["Nhóm", "Số", "Người mặc", "Tên in", "Số in", "Sản phẩm", "Màu", "Size", "Số lượng", "File in"]
  const rows = sections(piecesOf(order, prints)).flatMap((s) => s.pieces).map(({ item, sides }) => [
    item.group ? `${item.group.group_no}${item.group.label ? ` ${item.group.label}` : ""}` : "", item.group?.no ?? "",
    item.group?.member ?? "", item.group?.print_name ?? "",
    // As text, or Excel makes 7 of "07"
    item.group?.print_number ? `="${item.group.print_number.replace(/[^\p{L}\p{N} ]/gu, "")}"` : "",
    item.title, item.color ?? "", item.size ?? "", item.quantity,
    sides.flatMap((s) => s.spec.prints[0].files.map((f) => f.name)).join(" "),
  ])
  const line = (cells: (string | number)[]) => cells.map((c, i) => (i === 4 && String(c).startsWith("=") ? `"${String(c).replace(/"/g, '""')}"` : cell(c))).join(",")
  return `\uFEFF${[head, ...rows].map(line).join("\r\n")}\r\n`
}
