import { DEFAULT_GARMENT_COLORS, type GarmentColor, type ShirtType } from "@tshirt-platform/shared"
import { LINE_RANGES } from "../../lib/design-templates/lines"
import type { Template, TemplateLine } from "./templates"

/** What the editor starts from: a template to change, one to copy, or nothing yet */
export type Start = { mode: "edit" | "copy"; template: Template } | { mode: "new"; kind: Template["kind"] }

export type Draft = {
  name: string
  cloth: string
  is_visible: boolean
  /** False: offered for every product, whatever is ticked below */
  limited: boolean
  product_types: ShirtType[]
  product_ids: string[]
  lines: TemplateLine[]
}

const FIRST_LINE: TemplateLine = { text: "CHỮ CỦA BẠN", font: "Áp phích", color: "ink", width: 640, y: 300, maxHeight: 200 }

export function draftOf(start: Start): Draft {
  if (start.mode === "new") {
    return { name: "", cloth: "Trắng", is_visible: true, limited: false, product_types: [], product_ids: [], lines: start.kind === "text" ? [FIRST_LINE] : [] }
  }
  const { template: t, mode } = start
  return {
    name: mode === "copy" ? `${t.name.slice(0, 50)} (bản sao)` : t.name,
    cloth: t.cloth,
    is_visible: mode === "copy" || t.is_visible,
    limited: t.product_types.length + t.product_ids.length > 0,
    product_types: t.product_types,
    product_ids: t.product_ids,
    lines: t.lines ?? [],
  }
}

const within = (field: keyof typeof LINE_RANGES, value: number) =>
  Math.round(Math.min(LINE_RANGES[field][1], Math.max(LINE_RANGES[field][0], value)))

/** Room for an accent the old words did not have */
const HEADROOM = 1.08

/**
 * Other words in the place of the old ones. A line is as wide as it was set, so a shorter word would grow over
 * its neighbours: from the first change on it may not get higher than the old words were
 */
export function withWords(line: TemplateLine, text: string, height: number | undefined): TemplateLine {
  if (line.maxHeight !== undefined || !height) return { ...line, text }
  return { ...line, text, maxHeight: within("maxHeight", height * HEADROOM) }
}

/** Wider or narrower, with the height it may reach in step */
export function withSize(line: TemplateLine, width: number): TemplateLine {
  const { maxHeight } = line
  return { ...line, width, ...(maxHeight === undefined ? {} : { maxHeight: within("maxHeight", (maxHeight * width) / line.width) }) }
}

/** One more line under the lowest one, in its style */
export function addedLine(lines: TemplateLine[]): TemplateLine {
  const last = lines.reduce<TemplateLine | null>((low, l) => (!low || l.y > low.y ? l : low), null) ?? FIRST_LINE
  return { ...last, text: "DÒNG MỚI", width: 420, maxHeight: 90, y: within("y", last.y + 130) }
}

/** Top to bottom, as they are read on the shirt. The list itself is in the order they are painted */
export const readingOrder = (lines: TemplateLine[]): number[] =>
  lines.map((_, i) => i).sort((a, b) => lines[a].y - lines[b].y)

export const isBlank = (line: TemplateLine) => line.text.trim() === ""

/** Why it cannot be saved yet, or null */
export function draftProblem(draft: Draft, kind: Template["kind"], hasPicture: boolean): string | null {
  if (kind === "picture" && !hasPicture) return "Hãy chọn ảnh cho mẫu."
  if (!draft.name.trim()) return "Hãy đặt tên cho mẫu."
  if (kind === "text" && draft.lines.some(isBlank)) return "Có dòng chưa có chữ. Hãy gõ chữ hoặc xoá dòng đó."
  if (draft.limited && draft.product_types.length + draft.product_ids.length === 0) return "Hãy chọn ít nhất một loại hoặc một sản phẩm, hoặc chọn “Mọi sản phẩm”."
  return null
}

/** The chosen cloth and one of the other kind, so the words are seen on light and on dark */
export function clothPair(cloth: GarmentColor): [GarmentColor, GarmentColor] {
  const [light, dark] = [DEFAULT_GARMENT_COLORS[0], DEFAULT_GARMENT_COLORS[DEFAULT_GARMENT_COLORS.length - 1]]
  return [cloth, cloth.is_dark ? light : dark]
}

/** Lower case without Vietnamese accents, so "ban be" finds "Bạn bè" */
export const plain = (s: string) => s.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/\p{M}/gu, "").trim()

export function matches(t: Template, search: string): boolean {
  const wanted = plain(search)
  return [t.name, ...(t.lines ?? []).map((l) => l.text)].some((s) => plain(s).includes(wanted))
}

/** One step, or to the very front */
export function movedIds(ids: string[], id: string, to: -1 | 1 | "first"): string[] {
  const from = ids.indexOf(id)
  const at = to === "first" ? 0 : from + to
  if (from < 0 || at < 0 || at >= ids.length) return ids
  const rest = ids.filter((x) => x !== id)
  return [...rest.slice(0, at), id, ...rest.slice(at)]
}
