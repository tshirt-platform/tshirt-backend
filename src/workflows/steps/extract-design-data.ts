import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { parseGroupMember, type DesignSide, type GarmentSnapshot, type GroupMember, type PrintPlacement } from "@tshirt-platform/shared"

export type DesignItem = {
  order_item_id: string
  side: DesignSide
  quantity: number
  design_png_url: string
  design_json_url: string
  preview_url?: string
  placement?: PrintPlacement
  garment?: GarmentSnapshot
  group?: GroupMember
  notes?: string
}

export type ExtractDesignDataOutput = {
  order_id: string
  items: DesignItem[]
}

type OrderInput = {
  id: string
  items?: Array<{
    id: string
    title?: string | null
    product_title?: string | null
    quantity?: number
    metadata?: Record<string, unknown> | null
  }>
}

const SIDES: readonly string[] = ["front", "back"]

function isSide(v: unknown): v is DesignSide {
  return typeof v === "string" && SIDES.includes(v)
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v !== ""
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null
}

// One entry per printed side. Line items saved before multi-side designs carry
// design_png_url/design_json_url directly, and are read as a single side.
export function extractDesignItems(order: OrderInput): ExtractDesignDataOutput {
  const items: DesignItem[] = []

  for (const item of order.items ?? []) {
    const meta = item.metadata
    const quantity = item.quantity && item.quantity > 0 ? item.quantity : 1
    const missing = () =>
      new Error(`Missing design metadata on order item ${item.id}`)

    if (Array.isArray(meta?.designs) && meta.designs.length > 0) {
      const garment = asRecord(meta.garment) as GarmentSnapshot | null
      const group = parseGroupMember(meta.group)
      for (const raw of meta.designs) {
        const d = asRecord(raw)
        if (!d || !isSide(d.side) || !isNonEmptyString(d.png_url) || !isNonEmptyString(d.json_url)) {
          throw missing()
        }
        items.push({
          order_item_id: item.id,
          side: d.side,
          quantity,
          design_png_url: d.png_url,
          design_json_url: d.json_url,
          ...(isNonEmptyString(d.preview_url) ? { preview_url: d.preview_url } : {}),
          ...(asRecord(d.placement) ? { placement: d.placement as PrintPlacement } : {}),
          ...(garment ? { garment } : {}),
          ...(group ? { group } : {}),
        })
      }
      continue
    }

    if (!isNonEmptyString(meta?.design_png_url) || !isNonEmptyString(meta?.design_json_url)) {
      throw missing()
    }
    items.push({
      order_item_id: item.id,
      side: isSide(meta.design_side) ? meta.design_side : "front",
      quantity,
      design_png_url: meta.design_png_url,
      design_json_url: meta.design_json_url,
    })
  }

  return { order_id: order.id, items }
}

/** On the work order of every piece that is made: the shop has to find out before it sends the parcel */
const noteOf = (missing: string[]): string =>
  `Lúc đặt, đơn còn món không có thiết kế nên không có lệnh in: ${missing.join(", ")}. Hãy hỏi khách trước khi giao.`

/**
 * The designs of an order, without the lines that have none: one such line must not keep the others from being printed.
 * Checkout refuses them, but an admin can put one in. Fails only when nothing can be printed at all.
 */
export function printableItems(order: OrderInput): ExtractDesignDataOutput & { missing: string[] } {
  const items: DesignItem[] = []
  const missing: string[] = []
  let reason: unknown = null
  for (const item of order.items ?? []) {
    try {
      items.push(...extractDesignItems({ id: order.id, items: [item] }).items)
    } catch (error) {
      reason ??= error
      missing.push(item.product_title || item.title || item.id)
    }
  }
  if (items.length === 0 && reason) throw reason
  const notes = missing.length > 0 ? noteOf(missing) : null
  return { order_id: order.id, items: notes ? items.map((i) => ({ ...i, notes })) : items, missing }
}

export const extractDesignDataStep = createStep(
  "extract-design-data",
  async (input: { order: OrderInput }, { container }): Promise<StepResponse<ExtractDesignDataOutput>> => {
    const { missing, ...data } = printableItems(input.order)
    if (missing.length > 0) {
      container.resolve("logger").error(`Order ${data.order_id} has items without a design, not printed: ${missing.join(", ")}`)
    }
    return new StepResponse(data)
  }
)
