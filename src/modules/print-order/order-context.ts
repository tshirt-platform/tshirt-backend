import { parsePrintConfig } from "@tshirt-platform/shared"
import type { OrderContext } from "./print-plan"

export interface ContextQuery {
  graph(input: { entity: "order"; fields: string[]; filters: { id: string } }): Promise<{ data: unknown[] }>
}

type OrderRow = {
  display_id?: number | null
  items?: Array<{
    id: string
    title?: string | null
    product_title?: string | null
    product?: { metadata?: Record<string, unknown> | null } | null
  } | null> | null
}

/** The order's number and the ordered product. A deleted order or product leaves the package possible, with less in it */
export async function loadOrderContext(
  query: ContextQuery,
  job: { order_id: string; order_item_id?: string | null }
): Promise<OrderContext> {
  let order: OrderRow | undefined
  try {
    const { data } = await query.graph({
      entity: "order",
      fields: ["display_id", "items.id", "items.title", "items.product_title", "items.product.metadata"],
      filters: { id: job.order_id },
    })
    order = data[0] as OrderRow | undefined
  } catch {
    order = undefined
  }
  const item = order?.items?.find((i) => i && i.id === job.order_item_id)
  return {
    orderNo: order?.display_id != null ? String(order.display_id) : job.order_id,
    title: item?.product_title ?? item?.title ?? null,
    config: parsePrintConfig(item?.product?.metadata?.print_config),
  }
}
