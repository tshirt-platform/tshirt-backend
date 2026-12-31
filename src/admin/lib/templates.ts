import { DEFAULT_GARMENT_COLORS, findGarmentColor, parsePrintConfig, type GarmentColor, type ShirtType } from "@tshirt-platform/shared"
import type { TemplateLine } from "../../lib/design-templates/lines"
import { call, json } from "./api"

export type { TemplateLine }

export type Template = {
  id: string
  name: string
  kind: "text" | "picture"
  cloth: string
  lines: TemplateLine[] | null
  picture: { width: number; height: number; version: string } | null
  is_visible: boolean
  product_types: ShirtType[]
  product_ids: string[]
  thumb_version: string | null
}

export type TemplateBody = {
  name: string
  cloth: string
  is_visible: boolean
  product_types: ShirtType[]
  product_ids: string[]
  lines?: TemplateLine[]
  picture_key?: string
  thumb_key?: string | null
}

const BASE = "/admin/design-templates"

export async function listTemplates(): Promise<{ design_templates: Template[]; store_origins: string[] }> {
  return (await call(BASE)).json()
}

export async function createTemplate(body: TemplateBody & { kind: Template["kind"]; copy_of?: string }): Promise<void> {
  await call(BASE, json("POST", body))
}

export async function changeTemplate(id: string, body: Partial<TemplateBody>): Promise<void> {
  await call(`${BASE}/${id}`, json("POST", body))
}

export async function deleteTemplate(id: string): Promise<void> {
  await call(`${BASE}/${id}`, { method: "DELETE" })
}

export async function orderTemplates(ids: string[]): Promise<void> {
  await call(`${BASE}/order`, json("PUT", { ids }))
}

export async function uploadPicture(blob: Blob, use: "picture" | "thumb"): Promise<string> {
  const res = await call(`${BASE}/files?use=${use}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: blob })
  return ((await res.json()) as { key: string }).key
}

export const thumbUrl = (t: Template) => (t.thumb_version ? `${BASE}/${t.id}/files/thumb?v=${t.thumb_version}` : null)
export const pictureUrl = (t: Template) => (t.picture ? `${BASE}/${t.id}/files/picture?v=${t.picture.version}` : null)

export type ProductChoice = { id: string; title: string; colors: GarmentColor[] }
export const MAX_PRODUCTS = 200

export async function listProducts(): Promise<ProductChoice[]> {
  const query = new URLSearchParams({ fields: "id,title,metadata", limit: String(MAX_PRODUCTS), order: "title" })
  const body: { products: { id: string; title: string; metadata: Record<string, unknown> | null }[] } = await (
    await call(`/admin/products?${query}`)
  ).json()
  return body.products.map(({ id, title, metadata }) => ({ id, title, colors: parsePrintConfig(metadata?.print_config)?.colors ?? [] }))
}

/** The usual cloth colours, and those the shop's own products come in */
export function clothColors(products: ProductChoice[]): GarmentColor[] {
  return products.flatMap((p) => p.colors).reduce(
    (all, c) => (findGarmentColor(c.name, all) ? all : [...all, c]),
    DEFAULT_GARMENT_COLORS
  )
}

export const clothOf = (name: string, colors: GarmentColor[]): GarmentColor => findGarmentColor(name, colors) ?? DEFAULT_GARMENT_COLORS[0]
