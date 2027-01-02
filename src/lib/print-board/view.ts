import { parseGroupMember, parsePrintConfig, type DesignSide, type GroupMember, type PrintJobStatus, type PrintMethod } from "@tshirt-platform/shared"
import { parsePlacement } from "../../modules/print-order/placement"
import { firstOfEach, placeOf, type Place } from "../../modules/print-order/together"
import { orderedMethod } from "../../modules/print-order/print-plan"
import { discountsOf, type DiscountedOrder, type OrderDiscount } from "../discounts/order"
import type { MoneyOrder } from "../transfer/order-payment"
import { boardStatus, deriveStatus, type BoardStatus, type JobRow } from "./board"
import type { BoardPayment } from "./payments"

export interface JobDetail extends JobRow {
  order_item_id?: string | null
  side?: DesignSide | null
  preview_url?: string | null
  placement?: unknown
  garment_size?: string | null
  color_name?: string | null
  color_hex?: string | null
  needs_underbase?: boolean | null
  design_png_url?: string | null
  created_at?: Date | string | null
  quantity?: number | null
  group?: unknown
}

export interface OrderRow {
  id: string
  display_id: number
  created_at: string | Date
  status?: string | null
  email?: string | null
  currency_code: string
  total?: number | null
  items?: {
    id: string
    title: string
    quantity?: number
    detail?: { quantity?: number } | null
    metadata?: Record<string, unknown> | null
    product?: { metadata?: Record<string, unknown> | null } | null
    adjustments?: NonNullable<NonNullable<DiscountedOrder["items"]>[number]>["adjustments"]
  }[] | null
  shipping_methods?: DiscountedOrder["shipping_methods"]
  shipping_address?: Partial<Record<
    "first_name" | "last_name" | "phone" | "address_1" | "address_2" | "city" | "province", string | null
  >> | null
  payment_collections?: (NonNullable<MoneyOrder["payment_collections"]>[number] & {
    captured_amount?: number | null
    refunded_amount?: number | null
  })[] | null
}

export interface BoardJob {
  id: string
  order_item_id: string | null
  side: DesignSide | null
  /** How it was ordered to be printed */
  method: PrintMethod
  status: PrintJobStatus
  preview_url: string | null
  tracking_number: string | null
  /** The first job printed from the same file as this one, often itself */
  same_as: string
}

export interface BoardItem {
  id: string
  title: string
  quantity: number
  size: string | null
  color: string | null
  /** The group it was ordered in; null for a piece by itself */
  group: (GroupMember & { group_no: number; of: number }) | null
}

export interface BoardOrder {
  id: string
  display_id: number
  created_at: string
  /** The Medusa order itself was cancelled, whatever its print jobs say */
  order_canceled: boolean
  status: BoardStatus
  customer: { name: string; phone: string; address: string; email: string }
  currency_code: string
  total: number
  /** Already taken off the total */
  discounts: OrderDiscount[]
  /** What the courier still has to collect; null when nothing is left or it is paid another way */
  cod_total: number | null
  /** Only for an order paid by transfer */
  payment: BoardPayment | null
  items: BoardItem[]
  jobs: BoardJob[]
}

export function customerName(order: OrderRow): string {
  const a = order.shipping_address
  return [a?.first_name, a?.last_name].filter(Boolean).join(" ")
}

function codTotal(order: OrderRow, total: number): number | null {
  // Medusa keeps the total of a cancelled order as it was
  if (order.status === "canceled") return null
  const collections = order.payment_collections ?? []
  const providers = collections.flatMap((c) => c.payments ?? []).map((p) => p.provider_id)
  if (providers.some((p) => p && p !== "pp_system_default")) return null
  const due = total - collections.reduce((sum, c) => sum + Number(c.captured_amount ?? 0) - Number(c.refunded_amount ?? 0), 0)
  return due > 0 ? Math.round(due) : null
}

const text = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null)

export function toBoardOrder(order: OrderRow, jobs: JobDetail[], payment: BoardPayment | null = null): BoardOrder {
  const total = Math.round(Number(order.total ?? 0))
  const a = order.shipping_address
  const first = firstOfEach(jobs)
  const configs = new Map((order.items ?? []).map((i) => [i.id, parsePrintConfig(i.product?.metadata?.print_config)]))
  // City and province hold the same name for Vietnamese addresses
  const address = [...new Set([a?.address_1, a?.address_2, a?.city, a?.province].filter(Boolean))].join(", ")

  return {
    id: order.id,
    display_id: order.display_id,
    created_at: new Date(order.created_at).toISOString(),
    order_canceled: order.status === "canceled",
    status: boardStatus(deriveStatus(jobs), payment?.waiting === true, order.status === "canceled"),
    customer: { name: customerName(order), phone: a?.phone ?? "", address, email: order.email ?? "" },
    currency_code: order.currency_code,
    total,
    discounts: discountsOf(order),
    cod_total: payment ? payment.on_delivery || null : codTotal(order, total),
    payment,
    items: (order.items ?? []).map((i) => {
      const garment = i.metadata?.garment as Record<string, unknown> | null | undefined
      const job = jobs.find((j) => j.order_item_id === i.id)
      const member = parseGroupMember(i.metadata?.group)
      const place: Place["group"] = member && job ? placeOf(jobs, job).group : null
      return {
        id: i.id,
        title: i.title,
        quantity: i.quantity ?? i.detail?.quantity ?? 0,
        size: job?.garment_size ?? text(garment?.size),
        color: job?.color_name ?? text(garment?.color_name),
        group: member && { ...member, group_no: place?.group_no ?? 1, of: place?.of ?? member.no },
      }
    }),
    jobs: jobs.map((j) => ({
      id: j.id,
      order_item_id: j.order_item_id ?? null,
      side: j.side ?? null,
      method: orderedMethod(parsePlacement(j.placement), configs.get(j.order_item_id ?? "") ?? null),
      status: j.status,
      preview_url: j.preview_url ?? null,
      tracking_number: j.tracking_number ?? null,
      same_as: first.get(j.id) ?? j.id,
    })),
  }
}
