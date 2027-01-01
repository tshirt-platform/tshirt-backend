import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { createOrderFulfillmentWorkflow } from "@medusajs/medusa/core-flows"
import { promotions } from "../../src/lib/discounts/cart"
import { adminHeaders, DELIVERY, placeOrder, PRICE, seedShop, type Shop } from "../../tests/helpers/order-shop"

jest.setTimeout(180_000)

const TIERS = { enabled: true, combine: true, tiers: [{ from: 5, percent: 5 }, { from: 10, percent: 10 }] }

interface Line { id: string; quantity: number; adjustments?: { amount: number; code: string }[] }
interface Seen { total: number; items: Line[] }

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    describe("the discounts of an order that is changed", () => {
      let container: MedusaContainer
      let shop: Shop
      let headers: { headers: Record<string, string> }
      const service = () => promotions(container)

      beforeEach(async () => {
        container = getContainer()
        shop = await seedShop(container)
        headers = await adminHeaders(container)
        await service().saveQuantityTiers(TIERS)
      })

      const code = (name: string, type: "fixed" | "percentage", value: number, over: object = {}, promotion: object = {}) =>
        service().createPromotions([{
          code: name, type: "standard", status: "active",
          application_method: { type, value, target_type: "order", allocation: "across", currency_code: "vnd", ...over }, ...promotion,
        }] as never) as unknown as Promise<{ id: string }[]>

      const place = (quantity: number, codes: string[] = []) => placeOrder(container, shop, quantity, codes)
      const fetchOrder = async (id: string): Promise<Seen> =>
        (await api.get(`/admin/orders/${id}?fields=total,*items,*items.adjustments`, headers)).data.order
      const previewOf = async (id: string): Promise<Seen> => (await api.get(`/admin/orders/${id}/preview`, headers)).data.order
      const post = async (path: string, body: object = {}) => (await api.post(path, body, headers)).data
      const refusal = async (path: string, body: object = {}) => (await api.post(path, body, headers).catch((e: { response: unknown }) => e.response)) as { status: number; data: { message: string } }

      /** Edits the first line, checks that answer, preview and confirmed order agree, and returns the total */
      async function edit(id: string, quantity: number): Promise<number> {
        const before = await fetchOrder(id)
        await post("/admin/order-edits", { order_id: id })
        expect((await previewOf(id)).total).toBe(before.total)
        const { order_preview } = await post(`/admin/order-edits/${id}/items/item/${before.items[0].id}`, { quantity })
        expect((await previewOf(id)).total).toBe(order_preview.total)
        await post(`/admin/order-edits/${id}/request`)
        await post(`/admin/order-edits/${id}/confirm`)
        const after = await fetchOrder(id)
        expect(after.total).toBe(order_preview.total)
        expect(Number.isInteger(after.total)).toBe(true)
        return after.total
      }

      it("keeps a code and lets the tier follow the number of pieces", async () => {
        await code("SALE10", "percentage", 10)
        const id = await place(6, ["SALE10"])
        expect((await fetchOrder(id)).total).toBe(1_045_870)
        expect(await edit(id, 2)).toBe(383_200)
        expect(await edit(id, 12)).toBe(12 * PRICE * 0.9 * 0.9 + DELIVERY)
      })

      it("takes a tier away, gives one to an order that had none, and never goes below zero", async () => {
        expect(await edit(await place(12), 1)).toBe(224_000)
        expect(await edit(await place(2), 12)).toBe(12 * PRICE * 0.9 + DELIVERY)
      })

      it("takes a fixed amount off once, and no more than there is", async () => {
        await code("BOT300K", "fixed", 300_000)
        const id = await place(3, ["BOT300K"])
        expect((await fetchOrder(id)).total).toBe(3 * PRICE - 300_000 + DELIVERY)
        expect(await edit(id, 1)).toBe(DELIVERY)
        expect(await edit(id, 4)).toBe(4 * PRICE - 300_000 + DELIVERY)
      })

      it("uses the tiers and the code of its day, however they changed since", async () => {
        const [sale] = await code("SALE10", "percentage", 10, {}, { limit: 1 })
        const id = await place(6, ["SALE10"])
        await service().saveQuantityTiers({ ...TIERS, combine: false, tiers: [{ from: 3, percent: 50 }] })
        await service().updatePromotions([{ id: sale.id, status: "inactive", application_method: { value: 1 } }] as never)
        expect(await edit(id, 11)).toBe(Math.round(11 * PRICE * 0.9 * 0.9) + DELIVERY)
        await service().deletePromotions([sale.id])
        expect(await edit(id, 2)).toBe(383_200)
      })

      it("finds the discounts of an order nobody noted them for", async () => {
        await code("SALE10", "percentage", 10)
        const id = await place(6, ["SALE10"])
        await container.resolve("__pg_connection__").raw("delete from order_terms")
        const [sale] = await service().listPromotions({ code: "SALE10" } as never)
        await service().softDeletePromotions([sale.id])
        expect(await edit(id, 2)).toBe(383_200)
      })

      it("gives an order from before the first tier no discount it never had", async () => {
        await container.resolve("__pg_connection__").raw("delete from promotion")
        const id = await place(12)
        const db = container.resolve("__pg_connection__")
        await db.raw("delete from order_terms")
        await service().saveQuantityTiers(TIERS)
        expect(await edit(id, 13)).toBe(13 * PRICE + DELIVERY)
      })

      it("leaves the edit of a draft to Medusa, also when its preview is opened", async () => {
        await code("SALE10", "percentage", 10)
        const id = await place(3)
        const db = container.resolve("__pg_connection__")
        await db.raw(`update "order" set status = 'draft', is_draft_order = true where id = ?`, [id])
        await db.raw("delete from order_terms")
        const { items } = await fetchOrder(id)
        await post(`/admin/draft-orders/${id}/edit`)
        await post(`/admin/draft-orders/${id}/edit/promotions`, { promo_codes: ["SALE10"] })
        expect((await previewOf(id)).total).toBe(3 * PRICE * 0.9 + DELIVERY)
        await post(`/admin/draft-orders/${id}/edit/items/item/${items[0].id}`, { quantity: 6 })
        expect((await previewOf(id)).total).toBe(1_045_870)
        await post(`/admin/draft-orders/${id}/edit/request`)
        await post(`/admin/draft-orders/${id}/edit/confirm`)
        expect((await fetchOrder(id)).total).toBe(1_045_870)
        await post(`/admin/draft-orders/${id}/convert-to-order`)
        expect(await edit(id, 2)).toBe(383_200)
      })

      it("keeps a used-up code without counting a second use", async () => {
        const [sale] = await code("MOTLAN", "percentage", 10, {}, { limit: 1 })
        const id = await place(6, ["MOTLAN"])
        await container.resolve("__pg_connection__").raw("update promotion set used = 1 where id = ?", [sale.id])
        expect(await edit(id, 2)).toBe(383_200)
        expect((await service().retrievePromotion(sale.id)).used).toBe(1)
      })

      it("keeps delivery free, also when it is changed in the edit", async () => {
        await code("FREESHIP", "percentage", 100, { target_type: "shipping_methods", allocation: "across" })
        const id = await place(2, ["FREESHIP"])
        expect((await fetchOrder(id)).total).toBe(2 * PRICE)
        expect(await edit(id, 3)).toBe(3 * PRICE)
      })

      it("adds a new line at the discount of the whole order, and leaves an untouched edit alone", async () => {
        const id = await place(4)
        await post("/admin/order-edits", { order_id: id })
        const added = await post(`/admin/order-edits/${id}/items`, { items: [{ variant_id: shop.variant, quantity: 2 }] })
        expect(added.order_preview.total).toBe(6 * PRICE * 0.95 + DELIVERY)
        const line = added.order_preview.items.find((i: { actions?: { action: string; id: string }[] }) => i.actions?.some((a) => a.action === "ITEM_ADD"))
        const action = line.actions.find((a: { action: string }) => a.action === "ITEM_ADD").id
        const undone = (await api.delete(`/admin/order-edits/${id}/items/${action}`, headers)).data
        expect(undone.order_preview.total).toBe(4 * PRICE + DELIVERY)
        await api.delete(`/admin/order-edits/${id}`, headers)
        expect((await fetchOrder(id)).total).toBe(4 * PRICE + DELIVERY)
      })

      it("says so in Vietnamese when a code cannot be worked out, and confirms nothing", async () => {
        await code("SALE10", "percentage", 10)
        const id = await place(6, ["SALE10"])
        const db = container.resolve("__pg_connection__")
        await db.raw("delete from order_terms")
        await db.raw("update promotion set code = 'OTHER' where code = 'SALE10'")
        const { items } = await fetchOrder(id)
        await post("/admin/order-edits", { order_id: id })
        const step = await refusal(`/admin/order-edits/${id}/items/item/${items[0].id}`, { quantity: 2 })
        expect([step.status, step.data.message]).toEqual([400, expect.stringContaining("SALE10")])
        const confirm = await refusal(`/admin/order-edits/${id}/confirm`)
        expect([confirm.status, confirm.data.message]).toEqual([400, expect.stringContaining("SALE10")])
        expect((await fetchOrder(id)).total).toBe(1_045_870)
      })

      it("notes the tiers of the day a draft was placed, not of the day it was made", async () => {
        const id = await place(6)
        const db = container.resolve("__pg_connection__")
        await db.raw(`update "order" set status = 'draft', is_draft_order = true where id = ?`, [id])
        await db.raw("delete from order_terms")
        await service().saveQuantityTiers({ ...TIERS, tiers: [{ from: 5, percent: 7 }, { from: 8, percent: 12 }] })
        await post(`/admin/draft-orders/${id}/convert-to-order`)
        expect(await edit(id, 8)).toBe(8 * PRICE * 0.88 + DELIVERY)
      })

      describe("pieces that come back", () => {
        async function delivered(quantity: number, codes: string[] = []) {
          const id = await place(quantity, codes)
          const { items } = await fetchOrder(id)
          await createOrderFulfillmentWorkflow(container).run({
            input: { order_id: id, location_id: shop.location, items: [{ id: items[0].id, quantity }] },
          })
          return { id, line: items[0].id }
        }

        async function receive(id: string, line: string, quantity: number) {
          await post(`/admin/returns/${id}/receive`)
          await post(`/admin/returns/${id}/receive-items`, { items: [{ id: line, quantity }] })
          await post(`/admin/returns/${id}/receive/confirm`)
        }

        it("are given back at what was paid, and the others keep their price", async () => {
          const { id, line } = await delivered(10)
          const made = (await post("/admin/returns", { order_id: id, location_id: shop.location })).return
          await post(`/admin/returns/${made.id}/request-items`, { items: [{ id: line, quantity: 2 }] })
          await post(`/admin/returns/${made.id}/request`)
          await receive(made.id, line, 2)
          expect((await fetchOrder(id)).total).toBe(8 * PRICE * 0.9 + DELIVERY)
        })

        it.each(["exchanges", "claims"])("can be left alone again when their price cannot be worked out (%s)", async (kind) => {
          await code("SALE10", "percentage", 10)
          const { id, line } = await delivered(3, ["SALE10"])
          const answer = await post(`/admin/${kind}`, { order_id: id, ...(kind === "claims" ? { type: "replace" } : {}) })
          const own = (answer.exchange ?? answer.claim).id
          await post(`/admin/${kind}/${own}/inbound/items`, { location_id: shop.location, items: [{ id: line, quantity: 1 }] })
          const db = container.resolve("__pg_connection__")
          await db.raw("delete from order_terms")
          await db.raw("update promotion set code = 'OTHER' where code = 'SALE10'")
          const step = await refusal(`/admin/${kind}/${own}/outbound/items`, { items: [{ variant_id: shop.variant, quantity: 1 }] })
          expect(step.status).toBe(400)
          expect((await api.delete(`/admin/${kind}/${own}/request`, headers)).status).toBe(200)
          expect((await post("/admin/order-edits", { order_id: id })).order_change.status).toBe("pending")
        })

        it.each(["exchanges", "claims"])("cost nothing more when they are swapped for the same (%s)", async (kind) => {
          await code("BOT50K", "fixed", 50_000)
          const { id, line } = await delivered(3, ["BOT50K"])
          const paid = (await fetchOrder(id)).total
          const answer = await post(`/admin/${kind}`, { order_id: id, ...(kind === "claims" ? { type: "replace" } : {}) })
          const own = (answer.exchange ?? answer.claim).id
          await post(`/admin/${kind}/${own}/inbound/items`, { location_id: shop.location, items: [{ id: line, quantity: 1 }] })
          const { order_preview } = await post(`/admin/${kind}/${own}/outbound/items`, { items: [{ variant_id: shop.variant, quantity: 1 }] })
          const swapped = (order_preview.items as { adjustments?: { amount: number }[]; quantity: number }[])
          expect(swapped.every((i) => (i.adjustments ?? []).length === 1)).toBe(true)
          expect(Number.isInteger(order_preview.total)).toBe(true)
          await post(`/admin/${kind}/${own}/request`)
          expect((await fetchOrder(id)).total).toBe(order_preview.total)
          // The old piece counts until it is back
          const [back] = (await api.get(`/admin/returns?order_id=${id}`, headers)).data.returns
          await receive(back.id, line, 1)
          const { total } = await fetchOrder(id)
          expect(Number.isInteger(total)).toBe(true)
          expect(paid - total).toBeGreaterThanOrEqual(0)
          expect(paid - total).toBeLessThanOrEqual(3)
        })
      })
    })
  },
})
