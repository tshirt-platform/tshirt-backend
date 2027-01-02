import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { promotions } from "../../src/lib/discounts/cart"
import { adminHeaders, PRICE, seedShop, type Shop } from "../../tests/helpers/order-shop"

jest.setTimeout(180_000)

const design = (side: "front" | "back", name: string) => ({ side, png_url: `https://files.test/${name}.png`, json_url: `https://files.test/${name}.json` })
const ID = "group-1"

interface Line { id: string; quantity: number; unit_price: number; metadata: { group?: { no: number } } | null }

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    describe("groups of garments and fees in a cart", () => {
      let container: MedusaContainer
      let shop: Shop
      let store: { headers: Record<string, string> }
      let cart: string

      const answer = (run: Promise<unknown>) => run.catch((e: { response: unknown }) => e.response) as Promise<{ status: number; data: { code?: string; cart?: { items: Line[]; item_total: number } } }>
      const lines = async (): Promise<Line[]> => ((await api.get(`/store/carts/${cart}?fields=*items`, store)).data.cart.items as Line[])
      const member = (no: number, more: object = {}) => ({ id: ID, kind: "pictures", no, member: `Người ${no}`, ...more })
      const item = (no: number, designs = [design("front", `d${no}`)], group: object = {}) =>
        ({ variant_id: shop.variant, quantity: 1, metadata: { designs, group: member(no, group) } })
      const put = (items: object[]) => answer(api.put(`/store/carts/${cart}/groups/${ID}`, { items }, store))
      const setSelling = async (data: object) => {
        const { headers } = admin
        const { data: site } = await api.get("/admin/site", { headers })
        await api.put("/admin/site/selling", { version: site.versions?.selling ?? null, value: { ...site.groups.selling, ...data } }, { headers })
      }
      let admin: { headers: Record<string, string> }

      beforeEach(async () => {
        container = getContainer()
        shop = await seedShop(container)
        admin = await adminHeaders(container)
        const key = await container.resolve(Modules.API_KEY).createApiKeys({ title: "Store", type: "publishable", created_by: "test" })
        await container.resolve("link").create({ [Modules.API_KEY]: { publishable_key_id: key.id }, [Modules.SALES_CHANNEL]: { sales_channel_id: shop.channel } })
        store = { headers: { "x-publishable-api-key": key.token } }
        cart = (await api.post("/store/carts", { region_id: shop.region }, store)).data.cart.id
        await setSelling({ second_side_fee: 50_000, name_fee: 10_000, max_group: 4 })
      })

      it("charges for a second side and for a name, and stops when they are gone", async () => {
        const add = { variant_id: shop.variant, quantity: 1, metadata: { designs: [design("front", "a"), design("back", "b")] } }
        const added = await answer(api.post(`/store/carts/${cart}/line-items`, add, store))
        expect(added.data.cart?.items[0]).toMatchObject({ unit_price: PRICE + 50_000 })
        expect(added.data.cart?.item_total).toBe(PRICE + 50_000)

        const [line] = await lines()
        const change = (body: object) => answer(api.post(`/store/carts/${cart}/line-items/${line.id}`, body, store))
        expect((await change({ quantity: 3 })).data.cart?.item_total).toBe(3 * (PRICE + 50_000))

        // The shop changes its fee: the next look at the cart has it
        await setSelling({ second_side_fee: 60_000 })
        expect((await answer(api.post(`/store/carts/${cart}`, {}, store))).data.cart?.item_total).toBe(3 * (PRICE + 60_000))

        const plain = await change({ quantity: 3, metadata: { designs: [design("front", "a")] } })
        expect(plain.data.cart).toMatchObject({ item_total: 3 * PRICE, items: [{ unit_price: PRICE }] })
      })

      it("puts a group in, replaces it whole and takes it out", async () => {
        expect((await put([item(1), item(2, undefined, { kind: "pictures" }), item(3, [design("front", "x"), design("back", "y")])])).status).toBe(200)
        expect((await lines()).map((l) => l.unit_price).sort()).toEqual([PRICE, PRICE, PRICE + 50_000])

        // Two of them exactly as they were: they must not be added to what is taken out
        expect((await put([item(1), item(2)])).status).toBe(200)
        expect((await lines()).map((l) => [l.metadata?.group?.no, l.quantity]).sort()).toEqual([[1, 1], [2, 1]])

        expect((await answer(api.delete(`/store/carts/${cart}/groups/${ID}`, store))).status).toBe(200)
        expect(await lines()).toEqual([])
      })

      it("charges for names", async () => {
        const named = (no: number, name: string) => item(no, undefined, { kind: "names", print_name: name })
        await put([named(1, "AN"), named(2, "BÌNH")])
        expect((await lines()).map((l) => l.unit_price)).toEqual([PRICE + 10_000, PRICE + 10_000])
      })

      it("keeps the customer's code when the only group is replaced", async () => {
        await promotions(container).createPromotions({
          code: "SALE10", type: "standard", status: "active",
          application_method: { type: "percentage", value: 10, target_type: "order", allocation: "across", currency_code: "vnd" },
        } as never)
        await put([item(1)])
        expect((await answer(api.post(`/store/carts/${cart}/discount-code`, { code: "SALE10" }, store))).status).toBe(200)
        expect((await put([item(1), item(2)])).status).toBe(200)
        const { data } = await api.get(`/store/carts/${cart}?fields=discount_total,item_total,promotions.code`, store)
        expect(data.cart.promotions).toMatchObject([{ code: "SALE10" }])
        expect(data.cart.discount_total).toBe(2 * PRICE * 0.1)
      })

      it("is there once when it is sent twice at the same time", async () => {
        const both = await Promise.all([put([item(1), item(2)]), put([item(1), item(2)])])
        expect(both.map((r) => r.status)).toEqual([200, 200])
        expect((await lines()).map((l) => [l.metadata?.group?.no, l.quantity]).sort()).toEqual([[1, 1], [2, 1]])
      })

      it("leaves the group as it was when a new one is refused", async () => {
        await put([item(1)])
        expect((await put([item(1), item(1)])).data.code).toBe("group_broken")
        expect((await put([{ ...item(1), metadata: { group: member(1) } }])).data.code).toBe("group_broken")
        expect((await put([1, 2, 3, 4, 5].map((n) => item(n)))).data.code).toBe("group_too_large")
        expect((await put([item(1), { ...item(2), variant_id: "variant_gone" }])).status).toBeGreaterThanOrEqual(400)
        expect(await lines()).toHaveLength(1)
      })
    })
  },
})
