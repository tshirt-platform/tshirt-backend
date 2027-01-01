import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import AiPictureJob from "../../../../src/modules/ai-picture/models/ai-picture-job"
import type AiPictureService from "../../../../src/modules/ai-picture/service"
import { LOST_AFTER_MS, type Claim, type Limits } from "../../../../src/modules/ai-picture/service"

let n = 0
const claim = (over: Partial<Claim> = {}): Claim => {
  n += 1
  return { request_key: `key-${n}`, visitor: `visitor-${n}`, address: `address-${n}`, prompt: "mèo", provider: "stand-in", quality: "large", count: 2, ...over }
}
const limits = (over: Partial<Limits> = {}): Limits => ({
  shopDaily: 100, customerDaily: 5, addressDaily: 100, addressHourly: 12, atOnce: 50, dayStart: new Date(Date.now() - 3600_000), ...over,
})

jest.setTimeout(60_000)

moduleIntegrationTestRunner<AiPictureService>({
  moduleName: "aiPicture",
  resolve: "./src/modules/ai-picture",
  moduleModels: [AiPictureJob],
  testSuite: ({ service, MikroOrmWrapper }) => {
    const age = (id: string, ms: number) =>
      MikroOrmWrapper.getManager().execute("update ai_picture_job set created_at = ? where id = ?", [new Date(Date.now() - ms), id])
    const begin = async (over: Partial<Claim> = {}, max: Partial<Limits> = {}) => {
      const r = await service.claim(claim(over), limits(max))
      if ("refusal" in r) throw new Error(r.refusal)
      return r.job
    }
    const refusal = async (over: Partial<Claim>, max: Partial<Limits> = {}) => {
      const r = await service.claim(claim(over), limits(max))
      return "refusal" in r ? r.refusal : null
    }

    describe("claiming pictures", () => {
      it("starts one job for a click that arrives ten times at once", async () => {
        const same = claim()
        const all = await Promise.all(Array.from({ length: 10 }, () => service.claim(same, limits())))
        expect(all.filter((r) => "fresh" in r && r.fresh)).toHaveLength(1)
        expect(await service.listAiPictureJobs()).toHaveLength(1)
        expect(await service.usageSince(new Date(0))).toEqual([{ provider: "stand-in", quality: "large", pictures: 2 }])
      })

      it("never reserves more than the shop's day allows, also when many ask at once", async () => {
        const all = await Promise.all(Array.from({ length: 20 }, () => service.claim(claim(), limits({ shopDaily: 9 }))))
        expect(all.filter((r) => "job" in r)).toHaveLength(4)
        expect(all.filter((r) => "refusal" in r && r.refusal === "shop_limit")).toHaveLength(16)
      })

      it("draws one thing at a time for a customer, and forgets one whose server went away", async () => {
        const job = await begin({ visitor: "me" })
        expect(await refusal({ visitor: "me" })).toBe("still_running")
        await age(job.id, LOST_AFTER_MS + 1000)
        expect(await refusal({ visitor: "me" })).toBeNull()
      })

      it("keeps a network's day, counted in pictures, also for new visitors on it", async () => {
        for (const charged of [0, 2]) await service.finish((await begin({ address: "home" })).id, { failure: "failed", charged })
        expect(await refusal({ address: "home" }, { addressDaily: 3 })).toBe("network_limit")
        expect(await refusal({ address: "elsewhere" }, { addressDaily: 3 })).toBeNull()
        expect(await refusal({ address: "home" }, { addressDaily: 4 })).toBeNull()
      })

      it("counts a customer's day, and not what was free", async () => {
        for (const charged of [0, 2, 2]) await service.finish((await begin({ visitor: "me" })).id, { failure: "refused", charged })
        expect(await refusal({ visitor: "me" }, { customerDaily: 2 })).toBe("customer_limit")
        expect(await refusal({ visitor: "me" }, { customerDaily: 3 })).toBeNull()
      })

      it("starts again with the next day", async () => {
        const job = await begin({ visitor: "me" })
        await service.finish(job.id, { files: ["a"], charged: 2 })
        await age(job.id, 2 * 3600_000)
        expect(await refusal({ visitor: "me" }, { customerDaily: 1, shopDaily: 2 })).toBeNull()
      })

      it("slows an address down, free failures included", async () => {
        for (let i = 0; i < 3; i++) await service.finish((await begin({ address: "here" })).id, { failure: "refused", charged: 0 })
        expect(await refusal({ address: "here" }, { addressHourly: 3 })).toBe("address_limit")
        expect(await refusal({ address: "there" }, { addressHourly: 3 })).toBeNull()
        // The hour goes on across midnight
        expect(await refusal({ address: "here" }, { addressHourly: 3, dayStart: new Date() })).toBe("address_limit")
      })

      it("limits what is drawn at the same time", async () => {
        await begin()
        expect(await refusal({}, { atOnce: 1 })).toBe("busy")
      })
    })

    describe("afterwards", () => {
      it("writes an ending once", async () => {
        const { id } = await begin()
        expect(await service.finish(id, { files: ["ai-pictures/a.png"], charged: 1 })).toBe(true)
        expect(await service.finish(id, { failure: "failed", charged: 2 })).toBe(false)
        expect(await service.find(id)).toMatchObject({ status: "done", files: ["ai-pictures/a.png"], charged: 1, failure: null })
      })

      it("keeps the names of files noted before a failure, for the clean-up", async () => {
        const { id } = await begin()
        await service.noteFiles(id, ["ai-pictures/a.png"])
        await service.finish(id, { failure: "storage", charged: 2 })
        expect(await service.find(id)).toMatchObject({ status: "failed", files: ["ai-pictures/a.png"] })
      })

      it("pages through old jobs by id", async () => {
        const ids = (await Promise.all([begin(), begin(), begin()])).map((j) => j.id).sort()
        const first = await service.listStale(new Date(Date.now() + 1000), 2)
        expect(first.map((j) => j.id)).toEqual(ids.slice(0, 2))
        expect((await service.listStale(new Date(Date.now() + 1000), 2, ids[1])).map((j) => j.id)).toEqual(ids.slice(2))
      })

      it("forgets the person but keeps the count", async () => {
        const { id } = await begin({ prompt: "tên tôi" })
        await service.finish(id, { files: ["a"], charged: 2 })
        await age(id, 8 * 24 * 3600_000)
        const week = new Date(Date.now() - 7 * 24 * 3600_000)
        expect((await service.listStale(week, 10)).map((j) => j.id)).toEqual([id])
        await service.forget([id])
        expect(await service.find(id)).toMatchObject({ prompt: "", visitor: "", address: "", files: null, charged: 2 })
        expect(await service.listStale(week, 10)).toEqual([])
      })
    })
  },
})
