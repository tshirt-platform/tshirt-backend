import { inferShirtType, parsePrintConfig, type ShirtType } from "@tshirt-platform/shared"
import type { DesignTemplateRow } from "../../modules/design-template/service"
import { versionOf } from "./files"
import type { TemplateLine } from "./lines"

export interface ProductKind {
  id: string
  type: ShirtType
}

/** What a product is, by its settings or else by its address, as the store sees it */
export function kindOf(product: { id: string; handle?: string | null; metadata?: Record<string, unknown> | null }): ProductKind {
  return { id: product.id, type: parsePrintConfig(product.metadata?.print_config)?.shirt_type ?? inferShirtType(product.handle) }
}

/** An unknown product only gets what is offered for all of them */
export function isOffered(t: Pick<DesignTemplateRow, "product_types" | "product_ids">, product: ProductKind | null): boolean {
  if (t.product_types.length === 0 && t.product_ids.length === 0) return true
  return product !== null && (t.product_types.includes(product.type) || t.product_ids.includes(product.id))
}

const linesOf = (t: DesignTemplateRow) => (t.kind === "text" ? ((t.lines ?? []) as unknown as TemplateLine[]) : null)
const pictureOf = (t: DesignTemplateRow) =>
  t.picture_key ? { width: t.picture_width, height: t.picture_height, version: versionOf(t.picture_key) } : null

/** Everything the store needs to draw it, and nothing about where files are kept */
export const forStore = (t: DesignTemplateRow) => ({
  id: t.id,
  name: t.name,
  kind: t.kind,
  cloth: t.cloth,
  lines: linesOf(t),
  picture: pictureOf(t),
  thumb_version: t.thumb_key && versionOf(t.thumb_key),
})

export const forAdmin = (t: DesignTemplateRow) => ({
  ...forStore(t),
  is_visible: t.is_visible,
  product_types: t.product_types,
  product_ids: t.product_ids,
})
