import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { promotions } from "../../src/lib/discounts/cart"
import { giveBackUses, sweepUses } from "../../src/lib/discounts/give-back"
import { adminHeaders, DELIVERY, placeOrder, PRICE, seedShop, type Shop } from "../../tests/helpers/order-shop"

jest.setTimeout(180_000)

const EMAIL = { customer_id: null, customer_email: "a@example.com" }

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    let container: MedusaContainer
    let shop: Shop
    const service = () => promotions(container)

    beforeEach(async () => {
      container = getContainer()
      shop = await seedShop(container)
    })

    async function code(name: string, budget: object, over: object = {}): Promise<string> {
      const campaign = await service().createCampaigns({ name, campaign_identifier: name, budget } as never)
      const [made] = (await service().createPromotions([{
        code: name, type: "standard", status: "active", campaign_id: campaign.id,
        application_method: { type: "fixed", value: 50_000, target_type: "order", allocation: "across", currency_code: "vnd" }, ...over,
      }] as never)) as unknown as { id: string }[]
      return made.id
    }

    /** As completing a cart does it: the order, its cart, and the use counted */
    async function buy(name: string): Promise<string> {
      const id = await placeOrder(container, shop, 3, [name])
      const cart = await container.resolve(Modules.CART).createCarts({ currency_code: "vnd", email: EMAIL.customer_email })
      await container.resolve(ContainerRegistrationKeys.LINK).create({ [Modules.ORDER]: { order_id: id }, [Modules.CART]: { cart_id: cart.id } })
      await service().registerUsage([{ code: name, amount: 50_000 }] as never, EMAIL)
      return id
    }
    const used = async (id: string) => {
      const p = (await service().retrievePromotion(id, { relations: ["campaign", "campaign.budget"] })) as unknown as { used: number; campaign: { budget: { used: unknown } } }
      return [p.used, Number(p.campaign.budget.used)]
    }
    /** Without the event that Medusa sends, as if it was lost */
    const cancel = (id: string) =>
      container.resolve("__pg_connection__").raw(`update "order" set status = 'canceled', canceled_at = now() where id = ?`, [id])

    it("gives a use back when an order is cancelled in the admin", async () => {
      const sale = await code("SALE", { type: "usage", limit: 9 })
      const id = await buy("SALE")
      await cancelOrderWorkflow(container).run({ input: { order_id: id } })
      for (let tries = 0; tries < 50 && (await used(sale))[1] > 0; tries++) await new Promise((next) => setTimeout(next, 100))
      expect((await used(sale))[1]).toBe(0)
    })

    it("gives the use of a used-up code back once, however many ask at the same time", async () => {
      const sale = await code("MOTLAN", { type: "usage", limit: 2 }, { limit: 2 })
      const id = await buy("MOTLAN")
      await buy("MOTLAN")
      expect(await used(sale)).toEqual([2, 2])
      expect(await giveBackUses(container, id)).toBe(false)
      await cancel(id)
      await Promise.all([giveBackUses(container, id), giveBackUses(container, id), sweepUses(container)])
      await sweepUses(container)
      expect(await used(sale)).toEqual([1, 1])
    })

    it("gives back what was spent, and lets the same customer use the code again", async () => {
      const spent = await code("NGANSACH", { type: "spend", limit: 1_000_000, currency_code: "vnd" })
      const each = await code("MOIKHACH", { type: "use_by_attribute", attribute: "customer_email", limit: 1 })
      const orders = [await buy("NGANSACH"), await buy("MOIKHACH")]
      expect([(await used(spent))[1], (await used(each))[1]]).toEqual([50_000, 1])
      for (const id of orders) await cancel(id)
      await sweepUses(container)
      expect([(await used(spent))[1], (await used(each))[1]]).toEqual([0, 0])
      await expect(service().registerUsage([{ code: "MOIKHACH", amount: 1 }] as never, EMAIL)).resolves.not.toThrow()
    })

    it("counts an order as cancelled when all its print jobs are, not when one is", async () => {
      const sale = await code("SALE", { type: "usage", limit: 9 })
      const id = await buy("SALE")
      const jobs = container.resolve("printOrder")
      const job = { order_id: id, design_png_url: "x", design_json_url: "x", design_side: "front" }
      const made = (await jobs.createPrintJobs([{ ...job, status: "cancelled" }, { ...job, status: "pending" }] as never)) as unknown as { id: string }[]
      await sweepUses(container)
      expect((await used(sale))[1]).toBe(1)
      await jobs.cancel(made[1].id)
      await sweepUses(container)
      expect((await used(sale))[1]).toBe(0)
    })

    it("leaves a draft alone that was never counted, and a code that is another one by now", async () => {
      const sale = await code("SALE", { type: "usage", limit: 9 })
      await buy("SALE")
      const draft = await placeOrder(container, shop, 3, ["SALE"])
      await cancel(draft)
      expect(await giveBackUses(container, draft)).toBe(false)
      expect((await used(sale))[1]).toBe(1)
    })

    it("gives the use of a code back that is off, over or renamed by then", async () => {
      const off = await code("TAT", { type: "usage", limit: 9 })
      const over = await code("HETHAN", { type: "usage", limit: 9 }, { limit: 9 })
      const orders = [await buy("TAT"), await buy("HETHAN")]
      await service().updatePromotions([{ id: off, status: "inactive", code: "TAT2" }] as never)
      await container.resolve("__pg_connection__").raw("update promotion_campaign set ends_at = now() - interval '1 day' where name = 'HETHAN'")
      for (const id of orders) {
        await cancel(id)
        expect(await giveBackUses(container, id)).toBe(true)
      }
      expect([(await used(off))[1], await used(over)]).toEqual([0, [0, 0]])
    })

    it("gives it back to the customer who used it, though the order has another email now", async () => {
      await code("MOIKHACH", { type: "use_by_attribute", attribute: "customer_email", limit: 1 })
      const id = await buy("MOIKHACH")
      await container.resolve("__pg_connection__").raw(`update "order" set email = 'b@example.com' where id = ?`, [id])
      await cancel(id)
      await giveBackUses(container, id)
      await service().registerUsage([{ code: "MOIKHACH", amount: 1 }] as never, EMAIL)
      await expect(service().registerUsage([{ code: "MOIKHACH", amount: 1 }] as never, EMAIL)).rejects.toThrow()
    })

    it("tries again after it went wrong", async () => {
      const sale = await code("SALE", { type: "usage", limit: 9 })
      const id = await buy("SALE")
      await cancel(id)
      const broken = jest.spyOn(Object.getPrototypeOf(Object.getPrototypeOf(service())), "revertUsage").mockRejectedValueOnce(new Error("away"))
      await expect(giveBackUses(container, id)).rejects.toThrow("away")
      broken.mockRestore()
      expect(await giveBackUses(container, id)).toBe(true)
      expect((await used(sale))[1]).toBe(0)
    })

    it("holds the smallest order of a code when goods are taken out, and is set by an admin only", async () => {
      const { headers } = await adminHeaders(container)
      const id = await code("TU500", { type: "usage", limit: 9 })
      const path = `/admin/promotion-minimums/${id}`
      const status = (send: Promise<unknown>) => send.then(() => 200, (e: { response: { status: number } }) => e.response.status)
      expect(await status(api.post(path, { minimum: 1 }))).toBe(401)
      expect(await status(api.post(path, { minimum: -1 }, { headers }))).toBe(400)
      expect(await status(api.get("/admin/promotion-minimums/promo_none", { headers }))).toBe(404)
      expect((await api.post(path, { minimum: 500_000 }, { headers })).data).toEqual({ minimum: 500_000 })

      const edit = async (order: string, quantity: number, keep = false): Promise<number> => {
        const { items } = (await api.get(`/admin/orders/${order}?fields=*items`, { headers })).data.order
        await api.post("/admin/order-edits", { order_id: order }, { headers })
        const { order_preview } = (await api.post(`/admin/order-edits/${order}/items/item/${items[0].id}`, { quantity }, { headers })).data
        if (keep) {
          await api.post(`/admin/order-edits/${order}/request`, {}, { headers })
          await api.post(`/admin/order-edits/${order}/confirm`, {}, { headers })
        } else await api.delete(`/admin/order-edits/${order}`, { headers })
        return order_preview.total
      }
      const order = await placeOrder(container, shop, 4, ["TU500"])
      expect(await edit(order, 3)).toBe(3 * PRICE - 50_000 + DELIVERY)
      expect(await edit(order, 2)).toBe(2 * PRICE + DELIVERY)
      expect(await edit(order, 5)).toBe(5 * PRICE - 50_000 + DELIVERY)
      // Once lost, it takes enough goods to have it back
      expect(await edit(order, 1, true)).toBe(PRICE + DELIVERY)
      expect(await edit(order, 2, true)).toBe(2 * PRICE + DELIVERY)
      expect(await edit(order, 3, true)).toBe(3 * PRICE - 50_000 + DELIVERY)
      // One the order has is kept when goods are added, also below its minimum
      const early = await placeOrder(container, shop, 3, ["TU500"])
      await container.resolve("__pg_connection__").raw(`update order_terms set terms = replace(terms::text, '500000', '900000')::jsonb where order_id = ?`, [early])
      expect(await edit(early, 4)).toBe(4 * PRICE - 50_000 + DELIVERY)
    })
  },
})
