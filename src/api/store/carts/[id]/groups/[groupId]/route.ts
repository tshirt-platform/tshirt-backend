import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { parseGroupMember } from "@tshirt-platform/shared"
import { z } from "zod"
import { BROKEN, groupRefusal } from "../../../../../../lib/group-orders/rules"
import { refuse, type Refused } from "../../../../../../lib/refusal"
import { loadGroup } from "../../../../../../lib/site/load"
import { replaceCartGroupWorkflow, type GroupItem } from "../../../../../../workflows/replace-cart-group"

/** Far above what a shop allows in a group; only there to keep a request from being endless */
const MOST_LINES = 500

const bodySchema = z.object({
  items: z.array(z.object({
    variant_id: z.string().min(1).max(64),
    quantity: z.number().int().min(1).max(10_000),
    metadata: z.record(z.unknown()),
  })).min(1).max(MOST_LINES),
})

const CLOSED: Refused = { code: "cart_closed", message: "Giỏ hàng này không còn mở. Hãy tải lại trang." }

/** The lines of a group in an open cart; null when the cart is gone or was ordered */
async function linesOf(req: MedusaRequest, cartId: string, groupId: string): Promise<string[] | null> {
  const [cart] = await req.scope.resolve(Modules.CART).listCarts({ id: cartId }, { select: ["id", "completed_at"], take: 1 })
  if (!cart || cart.completed_at) return null
  const lines = await req.scope.resolve(Modules.CART).listLineItems({ cart_id: cartId }, { select: ["id", "metadata"], take: null })
  return lines.filter((l) => parseGroupMember(l.metadata?.group)?.id === groupId).map((l) => l.id)
}

/** Puts a whole group into the cart, in place of what it had there. Prices and fees are worked out here, never sent */
export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const { id, groupId } = req.params
  const body = bodySchema.safeParse(req.body ?? {})
  if (!body.success) return refuse(res, 400, BROKEN)

  const items = body.data.items.flatMap((item): GroupItem[] => {
    const group = parseGroupMember(item.metadata.group)
    return group?.id === groupId ? [{ ...item, metadata: { ...item.metadata, group } }] : []
  })
  if (items.length < body.data.items.length) return refuse(res, 400, BROKEN)
  const refusal = groupRefusal(items, (await loadGroup(req.scope, "selling")).max_group)
  if (refusal) return refuse(res, 400, refusal)

  const remove = await linesOf(req, id, groupId)
  if (!remove) return refuse(res, 409, CLOSED)
  await replaceCartGroupWorkflow(req.scope).run({ input: { cart_id: id, remove, items } })
  res.json({ id: groupId })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const { id, groupId } = req.params
  const remove = await linesOf(req, id, groupId)
  if (!remove) return refuse(res, 409, CLOSED)
  if (remove.length > 0) await replaceCartGroupWorkflow(req.scope).run({ input: { cart_id: id, remove, items: [] } })
  res.json({ id: groupId, deleted: true })
}
