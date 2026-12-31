import { DEFAULT_GARMENT_COLORS, type GarmentColor, type ShirtType } from "@tshirt-platform/shared"
import { FIRST_LINE, isBlank, type DraftLine } from "./template-lines"
import type { Template } from "./templates"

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
  lines: DraftLine[]
}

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
