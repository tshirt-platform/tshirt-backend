import { createHash, timingSafeEqual } from "node:crypto"
import { parseGroupMember } from "@tshirt-platform/shared"
import { discountsOf } from "../discounts/order"
import type { PaymentState } from "../transfer/payment"
import { methodOfProvider } from "../transfer/plans"

export type OrderRef = { id: string } | { displayId: number }

/** Accepts the full order id, or the short number shown to customers ("#12" or "12") */
export function parseOrderRef(input: string): OrderRef | null {
  const text = input.trim()
  if (/^order_[0-9A-Za-z]{10,40}$/.test(text)) return { id: text }
  const short = /^#?(\d{1,9})$/.exec(text)
  return short ? { displayId: Number(short[1]) } : null
}

const digest = (s: string) => createHash("sha256").update(s.trim().toLowerCase()).digest()

/** Compares emails without stopping at the first differing character */
export function sameEmail(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  return timingSafeEqual(digest(a), digest(b))
}

const SENT = ["shipped", "delivered"]

interface OrderItemInput {
  id: string
  title: string
  quantity?: number
  detail?: { quantity?: number } | null
  unit_price: number
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
  adjustments?: ({ code?: string | null; amount?: unknown } | null)[] | null
}

export interface OrderInput {
  id: string
  display_id: number
  status?: string | null
  total?: number | null
  email?: string | null
  created_at: string | Date
  currency_code: string
  shipping_total?: number | null
  /** Before a code for the delivery fee */
  original_shipping_total?: number | null
  shipping_methods?: { adjustments?: ({ code?: string | null; amount?: unknown } | null)[] | null }[] | null
  items?: OrderItemInput[] | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
    phone?: string | null
    address_1?: string | null
    address_2?: string | null
    city?: string | null
  } | null
  payment_collections?: { status?: string | null; payments?: { provider_id?: string | null }[] | null }[] | null
  metadata?: Record<string, unknown> | null
}

export interface JobInput {
  id: string
  order_item_id?: string | null
  side?: string | null
  status: string
  tracking_number?: string | null
}

/** Size and place of the print, for drawing it on a shirt */
function printOf(placement: unknown, side: "front" | "back") {
  const p = placement as { print_size_mm?: { width?: unknown; height?: unknown }; top_offset_mm?: unknown; horizontal_offset_mm?: unknown } | null | undefined
  const [width, height, top] = [p?.print_size_mm?.width, p?.print_size_mm?.height, p?.top_offset_mm]
  if (typeof width !== "number" || typeof height !== "number" || typeof top !== "number") return null
  // Orders placed before frames could be moved sideways carry no offset
  const offset = typeof p?.horizontal_offset_mm === "number" ? p.horizontal_offset_mm : 0
  return { side, width_mm: width, height_mm: height, top_mm: top, offset_x_mm: offset }
}

function designsOf(metadata: OrderItemInput["metadata"]) {
  const list = metadata && Array.isArray(metadata.designs) ? (metadata.designs as Record<string, unknown>[]) : []
  return list
    .filter((d) => (d.side === "front" || d.side === "back") && typeof d.png_url === "string")
    .map((d) => ({
      side: d.side as "front" | "back",
      image_url: typeof d.preview_url === "string" ? d.preview_url : (d.png_url as string),
      print: printOf(d.placement, d.side as "front" | "back"),
    }))
}

/**
 * What a customer may see of an order they proved they own. Notes and design files
 * meant for the print shop stay out. The lines and the delivery fee are as they were ordered, so the discounts
 * are listed by themselves; `adjustment` is all that lies between them and the total, a tax or a return included.
 */
export function toTrackingView(order: OrderInput, jobs: JobInput[], transfer: PaymentState | null = null) {
  const items = (order.items ?? []).map((i) => ({
    id: i.id,
    title: i.title,
    quantity: i.quantity ?? i.detail?.quantity ?? 0,
    unit_price: i.unit_price,
    thumbnail: i.thumbnail ?? null,
    designs: designsOf(i.metadata),
    garment: (i.metadata?.garment as Record<string, unknown> | undefined) ?? null,
    group: parseGroupMember(i.metadata?.group),
  }))
  const subtotal = items.reduce((n, i) => n + i.unit_price * i.quantity, 0)
  const shipping = order.original_shipping_total ?? order.shipping_total ?? 0
  const listed = Math.round(subtotal + shipping)
  const discounts = discountsOf(order)
  const ordered = Math.max(0, listed - discounts.reduce((n, d) => n + d.amount, 0))
  const canceled = order.status === "canceled" || (jobs.length > 0 && jobs.every((j) => j.status === "cancelled"))
  // Medusa brings the total of a cancelled order down to what was not refunded, which says nothing to a customer
  const total = canceled || order.total === null || order.total === undefined ? ordered : Math.round(Number(order.total))
  const address = order.shipping_address
  const collection = order.payment_collections?.[0]
  const provider = collection?.payments?.[0]?.provider_id

  return {
    id: order.id,
    display_id: order.display_id,
    canceled,
    created_at: new Date(order.created_at).toISOString(),
    currency_code: order.currency_code,
    items,
    subtotal,
    shipping_total: shipping,
    discounts,
    adjustment: total - listed,
    total,
    shipping_address: address
      ? {
          name: [address.first_name, address.last_name].filter(Boolean).join(" "),
          phone: address.phone ?? "",
          line: address.address_1 ?? "",
          ward: address.address_2 ?? "",
          province: address.city ?? "",
        }
      : null,
    payment: {
      method: provider ? (methodOfProvider(provider) ?? provider) : "cod",
      status: collection?.status ?? "not_paid",
      transfer: transfer && {
        waiting: transfer.waiting, due: transfer.due, received: transfer.received,
        missing: transfer.missing, on_delivery: transfer.on_delivery, to_return: transfer.to_return,
      },
    },
    note: typeof order.metadata?.note === "string" ? order.metadata.note : null,
    jobs: jobs.map((j) => ({
      id: j.id,
      order_item_id: j.order_item_id ?? null,
      side: j.side ?? null,
      // Nothing more happens to a print of a cancelled order, whether or not anybody pressed cancel on it
      status: canceled && !SENT.includes(j.status) ? "cancelled" : j.status,
      tracking_number: j.tracking_number ?? null,
    })),
  }
}
