import { ChangeActionType, Modules } from "@medusajs/framework/utils"
import type { CreateOrderChangeActionDTO, IOrderModuleService } from "@medusajs/framework/types"
import type { Refused } from "../refusal"
import { promotions, type Scope } from "./cart"
import type { Adjustment } from "./compute"
import {
  keptLines, keptPieces, lineAdjustments, sameAdjustments, type EditedLine, type HeldAdjustment,
} from "./edited-lines"
import { countGoods, GOODS, minimumOf } from "./minimum"
import { termsOfOrder, TERMS_FIELDS, type TermsOrder } from "./load-terms"
import { codesOf, type Terms } from "./terms"
import { isTierCode, tierFrom } from "./tiers"

const { ITEM_ADJUSTMENTS_REPLACE, SHIPPING_ADJUSTMENTS_REPLACE, ITEM_ADD, ITEM_UPDATE, ITEM_REMOVE, SHIPPING_ADD, SHIPPING_REMOVE } = ChangeActionType
const OURS: string[] = [ITEM_ADJUSTMENTS_REPLACE, SHIPPING_ADJUSTMENTS_REPLACE]
/**
 * What makes the discounts of an order be worked out again. A plain return is not among them: pieces that come back
 * are given back at what was paid for them, and the others keep their price.
 */
const CAUSES: Record<string, string[]> = {
  edit: [ITEM_ADD, ITEM_UPDATE, ITEM_REMOVE, SHIPPING_ADD, SHIPPING_REMOVE],
  claim: [ITEM_ADD],
  exchange: [ITEM_ADD],
}

type Order = Omit<TermsOrder, "items" | "shipping_methods"> & { currency_code: string; is_draft_order?: boolean; items: EditedLine[]; shipping_methods: EditedLine[] }
type Preview = Pick<Order, "items" | "shipping_methods">
interface Change {
  id: string
  change_type?: string | null
  version: number
  actions?: { id: string; action: string }[] | null
}

const ORDER_FIELDS = [...TERMS_FIELDS, "currency_code", "is_draft_order", "version", "items.*", "items.detail.*", "items.adjustments.*", "shipping_methods.*", "shipping_methods.adjustments.*"]
const orders = (scope: Scope) => scope.resolve(Modules.ORDER) as IOrderModuleService

async function withProducts(scope: Scope, items: EditedLine[]): Promise<EditedLine[]> {
  const ids = [...new Set(items.flatMap((i) => i.product_id ?? []))]
  if (ids.length === 0) return items
  const { data } = await scope.resolve("query").graph({
    entity: "product", fields: ["id", "collection_id", "type_id", "is_giftcard", "tags.id", "categories.id"], filters: { id: ids },
  })
  const known = new Map(data.map((p) => [p.id, p]))
  return items.map((i) => ({ ...i, product: known.get(i.product_id ?? "") ?? { id: i.product_id } }))
}

/** The pieces the order's discount by quantity began at. An order only falls below it when an edit takes pieces away */
function earned(order: Order, kept: number, edit: boolean): number {
  const froms = order.items.flatMap((i) => i.adjustments ?? []).map((a) => tierFrom(a.code) ?? 0)
  return edit && kept < keptPieces(order.items) ? 0 : Math.max(0, ...froms)
}

/**
 * What the smallest order of a code is held against. By the same rule only an edit that takes goods away can lose a code
 * the order has; one that was lost in an earlier edit comes back when there is enough in the order again.
 */
function goodsOf(order: Order, kept: EditedLine[], terms: Terms, edit: boolean): Record<string, number> {
  const now = countGoods(kept)
  // The order as it was read has no subtotals, so the two are compared by their prices
  const worth = (lines: EditedLine[]) => lines.reduce((n, l) => n + Number(l.unit_price ?? 0) * Number(l.quantity ?? 0), 0)
  if (edit && worth(kept) < worth(keptLines(order.items))) return now
  const carried = new Set([...order.items, ...order.shipping_methods].flatMap((l) => l.adjustments ?? []).filter((a) => Number(a.amount) > 0).map((a) => a.code))
  return { [GOODS]: Math.max(now[GOODS], ...terms.promotions.filter((p) => carried.has(p.code)).map((p) => minimumOf(p.rules))) }
}

function unknownCode(order: Order, terms: Terms): Refused | null {
  const known = codesOf(terms)
  const held = [...order.items, ...order.shipping_methods].flatMap((l) => l.adjustments ?? []).map((a) => a.code)
  const odd = held.find((code) => !code || (!isTierCode(code) && !known.includes(code)))
  if (odd === undefined) return null
  return { code: "edit_discount_unknown", message: `Không tính lại được giảm giá của đơn${odd ? ` (mã ${odd})` : ""}. Hãy huỷ thay đổi này, hoặc huỷ đơn và đặt lại.` }
}

async function wantedFor(scope: Scope, order: Order, preview: Preview, terms: Terms, edit: boolean) {
  const kept = await withProducts(scope, keptLines(preview.items))
  // The way back and the delivery of an exchange are new costs the code never covered
  const shipping = edit ? preview.shipping_methods.map((m) => ({ ...m, adjustments: undefined })) : []
  const context = { currency_code: order.currency_code, items: kept, shipping_methods: shipping, ...goodsOf(order, kept, terms, edit) }
  const service = promotions(scope)
  const actions = (await service.computePlaced(
    terms, context as unknown as Parameters<typeof service.computePlaced>[1], earned(order, keptPieces(preview.items), edit)
  )) as unknown as Adjustment[]
  const ids = new Map(terms.promotions.map((p) => [p.code, p.id]))
  const methods = new Map(shipping.map((m): [string, HeldAdjustment[]] => [m.id, actions
    .filter((a) => a.action === "addShippingMethodAdjustment" && a.shipping_method_id === m.id)
    .map((a) => ({ code: a.code, amount: Number(a.amount), promotion_id: ids.get(a.code ?? "") }))]))
  return { items: lineAdjustments(preview.items, order.items, actions, (code) => ids.get(code)), methods }
}

/**
 * Prices the change an admin is making to an order by the discounts the order was placed with, and writes that into
 * the change, so Medusa's preview and the confirmed order both have it. Medusa itself would leave the discounts at the
 * old amounts. True when something was written. Call it after every step of a change and before it is confirmed.
 */
export async function repriceChange(scope: Scope, orderId: string): Promise<boolean | { refused: Refused }> {
  const service = orders(scope)
  const found = (await service.listOrderChanges(
    { order_id: orderId, status: ["pending", "requested"] } as Parameters<IOrderModuleService["listOrderChanges"]>[0],
    { relations: ["actions"], order: { created_at: "DESC" }, take: 1 }
  )) as unknown as Change[]
  const change = found[0]
  const causes = CAUSES[change?.change_type ?? ""]
  if (!change || !causes) return false

  const { data } = await scope.resolve("query").graph({ entity: "order", fields: ORDER_FIELDS, filters: { id: orderId } })
  const order = data[0] as unknown as Order
  // Medusa prices the edit of a draft by itself, with the same kind of actions, and its terms are not settled yet
  if (order.is_draft_order) return false

  const actions = change.actions ?? []
  const old = actions.filter((a) => OURS.includes(a.action)).map((a) => a.id)
  const drop = async () => {
    if (old.length > 0) await service.softDeleteOrderChangeActions(old)
  }
  if (!actions.some((a) => causes.includes(a.action))) {
    await drop()
    return old.length > 0
  }

  const terms = await termsOfOrder(scope, order)
  if ("refused" in terms) return terms
  const refused = unknownCode(order, terms)
  if (refused) return { refused }

  const preview = (await service.previewOrderChange(orderId)) as unknown as Preview
  const { items, methods } = await wantedFor(scope, order, preview, terms, change.change_type === "edit")
  const lines = [...preview.items, ...preview.shipping_methods.filter((m) => methods.has(m.id)).map((m) => ({ ...m, quantity: 1, detail: null }))]
  if (sameAdjustments(lines, new Map([...items, ...methods]))) return false

  const write = (action: string) => ([id, adjustments]: [string, HeldAdjustment[]]) => ({
    order_change_id: change.id, order_id: orderId, version: change.version, action,
    details: { reference_id: id, adjustments: adjustments.map((a) => ({ ...a, [action === ITEM_ADJUSTMENTS_REPLACE ? "item_id" : "shipping_method_id"]: id })) },
  }) as unknown as CreateOrderChangeActionDTO
  // The last one written counts, so at no moment is the change without the right discounts
  await service.addOrderAction([...[...items].map(write(ITEM_ADJUSTMENTS_REPLACE)), ...[...methods].map(write(SHIPPING_ADJUSTMENTS_REPLACE))])
  await drop()
  return true
}
