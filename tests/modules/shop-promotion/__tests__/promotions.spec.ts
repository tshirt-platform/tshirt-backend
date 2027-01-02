import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import * as models from "@medusajs/promotion/dist/models/index.js"
import type ShopPromotionService from "../../../../src/modules/shop-promotion/service"
import type { QuantityTier } from "../../../../src/lib/discounts/tiers"

jest.setTimeout(60_000)

interface Line { id: string; quantity: number; subtotal: number; original_total: number; is_discountable: boolean; adjustments?: object[] }
const line = (id: string, quantity: number, price: number): Line => ({
  id, quantity, subtotal: quantity * price, original_total: quantity * price, is_discountable: true,
})
type Action = { action: string; code: string; item_id?: string; amount?: unknown }

moduleIntegrationTestRunner<ShopPromotionService>({
  moduleName: "promotion",
  resolve: "./src/modules/shop-promotion",
  moduleModels: Object.values(models),
  testSuite: ({ service }) => {
    /** What each code takes off, and off which line */
    async function off(items: Line[], codes: string[] = [], over: object = {}) {
      const context = { currency_code: "vnd", items, shipping_methods: [], ...over }
      const actions = (await service.computeActions(codes, context as never)) as unknown as Action[]
      const adds = actions.filter((a) => a.action.startsWith("add"))
      const sums: Record<string, number> = {}
      for (const a of adds) sums[a.code] = (sums[a.code] ?? 0) + Number(a.amount)
      return { sums, each: adds.map((a) => Number(a.amount)), total: Object.values(sums).reduce((n, v) => n + v, 0) }
    }
    const code = (name: string, type: "fixed" | "percentage", value: number, over: object = {}) =>
      service.createPromotions([{
        code: name, type: "standard", status: "active",
        application_method: { type, value, target_type: "order", allocation: "across", currency_code: "vnd", ...over },
      }] as never)
    const save = (tiers: QuantityTier[], enabled = true, combine = true) => service.saveQuantityTiers({ enabled, combine, tiers })

    describe("discounts by quantity", () => {
      beforeEach(() => save([{ from: 5, percent: 5 }, { from: 10, percent: 10 }]))

      it("counts all lines together and gives only the best row", async () => {
        expect((await off([line("a", 4, 100000)])).total).toBe(0)
        expect((await off([line("a", 2, 100000), line("b", 3, 200000)])).sums).toEqual({ "GIAM-TU-5-AO": 40000 })
        expect((await off([line("a", 4, 100000), line("b", 6, 100000)])).sums).toEqual({ "GIAM-TU-10-AO": 100000 })
        expect((await off([line("a", 300, 1000)])).sums).toEqual({ "GIAM-TU-10-AO": 30000 })
      })

      it("cannot be claimed: neither by naming the code nor by sending a count", async () => {
        const few = [line("a", 1, 100000)]
        expect((await off(few, ["GIAM-TU-10-AO"])).total).toBe(0)
        expect((await off(few, ["GIAM-TU-10-AO"], { total_pieces: 50, metadata: { total_pieces: 50 } })).total).toBe(0)
      })

      it("follows the setting at once, also for a cart that had the old discount", async () => {
        const held = { ...line("a", 10, 100000), adjustments: [{ id: "adj", code: "GIAM-TU-10-AO", item_id: "a", amount: 100000 }] }
        await save([{ from: 8, percent: 20 }])
        expect(await service.readQuantityTiers()).toEqual({ enabled: true, combine: true, tiers: [{ from: 8, percent: 20 }] })
        const actions = (await service.computeActions(["GIAM-TU-10-AO"], { currency_code: "vnd", items: [held], shipping_methods: [] } as never)) as unknown as Action[]
        expect(actions.map((a) => [a.action, a.code])).toEqual([["addItemAdjustment", "GIAM-TU-8-AO"], ["removeItemAdjustment", "GIAM-TU-10-AO"]])
        await save([{ from: 8, percent: 20 }], false)
        expect((await off([line("a", 10, 100000)])).total).toBe(0)
        expect(await service.readQuantityTiers()).toEqual({ enabled: false, combine: true, tiers: [{ from: 8, percent: 20 }] })
        await save([])
        expect(await service.readQuantityTiers()).toEqual({ enabled: false, combine: true, tiers: [] })
      })

      it("keeps the promotion of a row that stays, and writes nothing when nothing changed", async () => {
        const rows = async () => Object.fromEntries((await service.listPromotions({ is_automatic: true } as never, { relations: ["rules"] }))
          .map((p) => [p.code, { id: p.id, at: String((p as { updated_at?: unknown }).updated_at), rules: p.rules?.map((r) => r.id).sort() }]))
        const first = await rows()
        await save([{ from: 10, percent: 10 }, { from: 5, percent: 5 }])
        expect(await rows()).toEqual(first)

        await save([{ from: 5, percent: 7 }, { from: 8, percent: 9 }, { from: 10, percent: 10 }], true, false)
        const second = await rows()
        expect(second["GIAM-TU-5-AO"].id).toBe(first["GIAM-TU-5-AO"].id)
        expect(second["GIAM-TU-10-AO"].id).toBe(first["GIAM-TU-10-AO"].id)
        const ten = [line("a", 10, 100000)]
        expect((await off([line("a", 7, 100000)])).sums).toEqual({ "GIAM-TU-5-AO": 49000 })
        expect((await off([line("a", 9, 100000)])).sums).toEqual({ "GIAM-TU-8-AO": 81000 })
        expect((await off(ten)).sums).toEqual({ "GIAM-TU-10-AO": 100000 })
        expect((await service.readQuantityTiers()).combine).toBe(false)
        await save([{ from: 5, percent: 7 }])
        expect((await off(ten)).sums).toEqual({ "GIAM-TU-5-AO": 70000 })
        expect((await rows())["GIAM-TU-5-AO"].id).toBe(first["GIAM-TU-5-AO"].id)
      })

      it("comes before a code, which then works on what is left", async () => {
        await code("BOT50", "fixed", 50000)
        await code("SALE20", "percentage", 20)
        const ten = [line("a", 10, 100000)]
        expect((await off(ten, ["BOT50"])).sums).toEqual({ "GIAM-TU-10-AO": 100000, BOT50: 50000 })
        expect((await off(ten, ["SALE20"])).sums).toEqual({ "GIAM-TU-10-AO": 100000, SALE20: 180000 })
      })
    })

    it("gives only the better one when the shop does not combine them", async () => {
      await save([{ from: 5, percent: 10 }], true, false)
      await code("BOT50", "fixed", 50000)
      await code("BOT900", "fixed", 900000)
      const five = [line("a", 5, 200000)]
      expect((await off(five)).sums).toEqual({ "GIAM-TU-5-AO": 100000 })
      expect((await off(five, ["BOT50"])).sums).toEqual({ "GIAM-TU-5-AO": 100000 })
      expect((await off(five, ["BOT900"])).sums).toEqual({ BOT900: 900000 })
      expect((await off([line("a", 4, 200000)], ["BOT50"])).sums).toEqual({ BOT50: 50000 })
    })

    describe("the smallest order", () => {
      const first = async (name: string) => (await service.listPromotions({ code: [name] } as never))[0].id

      it("counts the goods before any discount, and cannot be claimed by sending an amount", async () => {
        await save([{ from: 5, percent: 50 }])
        await code("TU300", "fixed", 50000)
        await service.saveMinimum(await first("TU300"), 300000)
        expect((await off([line("a", 2, 149999)], ["TU300"])).total).toBe(0)
        expect((await off([line("a", 2, 149999)], ["TU300"], { metadata: { goods_total: 900000 } })).total).toBe(0)
        expect((await off([line("a", 2, 150000)], ["TU300"])).sums).toEqual({ TU300: 50000 })
        expect((await off([line("a", 5, 60000)], ["TU300"])).sums).toEqual({ "GIAM-TU-5-AO": 150000, TU300: 50000 })
      })

      it("is replaced, taken away, and leaves the other rules alone", async () => {
        await service.createPromotions([{
          code: "VIP", type: "standard", status: "active", rules: [{ attribute: "customer.groups.id", operator: "in", values: ["vip"] }],
          application_method: { type: "fixed", value: 1000, target_type: "order", allocation: "across", currency_code: "vnd" },
        }] as never)
        const id = await first("VIP")
        const attributes = async () => (await service.retrievePromotion(id, { relations: ["rules"] })).rules?.map((r) => r.attribute).sort()
        await service.saveMinimum(id, 300000)
        await service.saveMinimum(id, 200000)
        expect(await service.readMinimum(id)).toEqual({ minimum: 200000 })
        expect(await attributes()).toEqual(["customer.groups.id", "goods_total"])
        await service.saveMinimum(id, 0)
        expect(await service.readMinimum(id)).toEqual({ minimum: 0 })
        expect(await attributes()).toEqual(["customer.groups.id"])
      })

      it("is not for a discount by quantity, nor for what does not exist", async () => {
        await save([{ from: 5, percent: 5 }])
        expect(await service.readMinimum(await first("GIAM-TU-5-AO"))).toEqual({ minimum: null })
        expect(await service.readMinimum("promo_none")).toBeNull()
      })
    })

    describe("whole amounts", () => {
      it("takes exactly the fixed amount off, in whole dong per line", async () => {
        await code("BOT50", "fixed", 50000)
        const r = await off([line("a", 1, 99000), line("b", 1, 99000), line("c", 1, 99000)], ["BOT50"])
        expect(r.sums).toEqual({ BOT50: 50000 })
        expect(r.each.every(Number.isInteger)).toBe(true)
      })

      it("rounds a percentage once, over the whole cart", async () => {
        await code("SALE7", "percentage", 7)
        const r = await off([line("a", 1, 33333), line("b", 1, 33333), line("c", 1, 33333)], ["SALE7"])
        expect(r.total).toBe(Math.round(99999 * 0.07))
        expect(r.each.every(Number.isInteger)).toBe(true)
      })

      it("never takes off more than there is", async () => {
        await code("HET", "fixed", 900000)
        await code("NUA", "percentage", 50)
        const odd = [line("a", 1, 33333), line("b", 1, 33333), line("c", 1, 33333)]
        expect((await off(odd, ["HET"])).total).toBe(99999)
        expect((await off(odd, ["NUA", "HET"])).total).toBe(99999)
        await save([{ from: 2, percent: 7 }])
        expect((await off(odd, ["NUA", "HET"])).total).toBe(99999)
      })

      it("leaves a currency with decimals alone", async () => {
        await code("SALE7", "percentage", 7, { currency_code: undefined })
        expect((await off([line("a", 1, 10.5)], ["SALE7"], { currency_code: "eur" })).total).toBeCloseTo(0.735)
      })
    })
  },
})
