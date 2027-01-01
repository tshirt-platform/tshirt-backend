import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import OrderEmail from "../../../../src/modules/order-email/models/order-email"
import type OrderEmailService from "../../../../src/modules/order-email/service"
import { LOST_AFTER_MS } from "../../../../src/modules/order-email/service"

jest.setTimeout(60_000)
/** One after the other, a minute apart */
const events = (kinds: string[]) => kinds.map((kind, i) => ({ kind, at: new Date(Date.UTC(2026, 0, 1, 0, i)) }))
const times = <T>(n: number, run: () => Promise<T>) => Promise.all(Array.from({ length: n }, run))

moduleIntegrationTestRunner<OrderEmailService>({
  moduleName: "orderEmail",
  resolve: "./src/modules/order-email",
  moduleModels: [OrderEmail],
  testSuite: ({ service, MikroOrmWrapper }) => {
    const sql = (text: string, params: unknown[] = []) => MikroOrmWrapper.getManager().execute(text, params)

    describe("each email once", () => {
      it("is written down once for an event that arrives ten times at once", async () => {
        const added = await times(10, () => service.note("order_1", events(["order_placed", "new_order"])))
        expect(added.reduce((a, b) => a + b, 0)).toBe(2)
        expect(await service.listOrderEmails()).toHaveLength(2)
      })
      it("goes to one of several servers asking at once", async () => {
        for (const order of ["order_1", "order_2", "order_3"]) await service.note(order, events(["order_placed"]))
        const taken = (await times(10, () => service.claim())).filter((r) => r !== null)
        expect(new Set(taken.map((r) => r.id)).size).toBe(3)
        expect(taken).toHaveLength(3)
      })
      it("stays sent when the same thing is reported again", async () => {
        await service.note("order_1", events(["paid"]))
        const row = await service.claim()
        await service.finish(row!.id, { state: "sent" })
        expect(await service.note("order_1", events(["paid"]))).toBe(0)
        expect(await service.claim()).toBeNull()
        expect(await service.listOrderEmails()).toMatchObject([{ state: "sent", attempts: 1, error: null }])
      })
    })

    describe("the order of things", () => {
      it("holds back the news of an order until the earlier ones are through, but not those of others", async () => {
        await service.note("order_1", events(["order_placed", "printing", "new_order"]))
        await service.note("order_2", events(["order_placed", "printing"]))
        const first = [await service.claim(), await service.claim(), await service.claim()]
        expect(first.map((r) => `${r?.order_id} ${r?.kind}`).sort()).toEqual(["order_1 new_order", "order_1 order_placed", "order_2 order_placed"])
        expect(await service.claim()).toBeNull()
        await service.finish(first.find((r) => r?.order_id === "order_2")!.id, { state: "failed", error: "x" })
        expect(await service.claim()).toMatchObject({ order_id: "order_2", kind: "printing" })
      })
      it("tries the earlier one at once when there is more to tell", async () => {
        await service.note("order_1", events(["order_placed"]))
        const { id } = (await service.claim())!
        await service.finish(id, { state: "pending", error: "x", retryAt: new Date(Date.now() + 3600_000) })
        await service.note("order_1", events(["order_placed", "printing"]))
        expect(await service.claim()).toMatchObject({ id, attempts: 2 })
      })
      it("sends everything that failed in the order it happened, and not as if each was asked for", async () => {
        // Written down in the wrong order, as a sweep may find them
        await service.note("order_1", events(["order_placed", "paid", "shipped"]).reverse())
        for (let i = 0; i < 3; i++) await service.finish((await service.claim())!.id, { state: "failed", error: "x" })
        expect(await service.againFailed(new Date(0))).toBe(3)
        for (const kind of ["order_placed", "paid", "shipped"]) {
          const row = await service.claim()
          expect(row).toMatchObject({ kind, by_hand: false, resends: 1 })
          await service.finish(row!.id, { state: "sent" })
        }
      })
      it("lets the one an admin asked for go past the others", async () => {
        await service.note("order_1", events(["order_placed", "paid"]))
        for (let i = 0; i < 2; i++) await service.finish((await service.claim())!.id, { state: "failed", error: "x" })
        await service.againFailed(new Date(0))
        await service.claim()
        const [paid] = await service.listOrderEmails({ kind: "paid" })
        await sql("update order_email set state = 'failed' where id = ?", [paid.id])
        await service.again(paid.id)
        expect(await service.claim()).toMatchObject({ kind: "paid", by_hand: true })
      })
    })

    describe("trying again", () => {
      it("waits for its time and counts the tries", async () => {
        await service.note("order_1", events(["paid"]))
        const { id } = (await service.claim())!
        await service.finish(id, { state: "pending", error: "x", retryAt: new Date(Date.now() + 60_000) })
        expect(await service.claim()).toBeNull()
        await sql("update order_email set next_try_at = now() where id = ?", [id])
        expect(await service.claim()).toMatchObject({ id, attempts: 2, error: "x" })
      })
      it("sends one for a double click on the button, and none while one is on its way", async () => {
        await service.note("order_1", events(["paid"]))
        const { id } = (await service.claim())!
        expect(await service.again(id)).toBe(false)
        await service.finish(id, { state: "sent" })
        expect((await times(5, () => service.again(id))).filter(Boolean)).toHaveLength(1)
        expect(await service.claim()).toMatchObject({ id, resends: 1, attempts: 1 })
      })
      it("gives up what a stopped server left, and keeps it out of sending everything again", async () => {
        await service.note("order_1", events(["paid"]))
        await service.note("order_2", events(["paid"]))
        const lost = (await service.claim())!
        const failed = (await service.claim())!
        await service.finish(failed.id, { state: "failed", error: "x" })
        expect(await service.giveUpLost()).toBe(0)
        expect(await service.giveUpLost(Date.now() + LOST_AFTER_MS + 1000)).toBe(1)
        // The server was only slow: what it says now comes too late
        expect(await service.finish(lost.id, { state: "sent" })).toBe(false)
        expect(await service.againFailed(new Date(0))).toBe(1)
        expect(await service.claim()).toMatchObject({ id: failed.id })
        expect(await service.retrieveOrderEmail(lost.id)).toMatchObject({ state: "failed", uncertain: true })
      })
    })
  },
})
