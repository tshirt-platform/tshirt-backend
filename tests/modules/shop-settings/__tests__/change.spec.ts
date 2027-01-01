import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import ShopSetting from "../../../../src/modules/shop-settings/models/shop-setting"
import type ShopSettingsService from "../../../../src/modules/shop-settings/service"

jest.setTimeout(60_000)

moduleIntegrationTestRunner<ShopSettingsService>({
  moduleName: "shopSettings",
  resolve: "./src/modules/shop-settings",
  moduleModels: [ShopSetting],
  testSuite: ({ service }) => {
    const valueOf = async (name: string) => (await service.read(name))?.value

    it("replaces the value, so that a key left out is gone", async () => {
      await service.change("t", () => ({ a: 1, deep: { b: 1, c: 2 } }))
      await service.change("t", () => ({ deep: { c: 3 } }))
      expect(await valueOf("t")).toEqual({ deep: { c: 3 } })
    })

    it("lets twenty changes at once each see the one before", async () => {
      await service.change("n", () => ({ n: 0 }))
      await Promise.all(Array.from({ length: 20 }, () => service.change("n", (v) => ({ n: Number(v?.n) + 1 }))))
      expect(await valueOf("n")).toEqual({ n: 20 })
    })

    it("gives every save a version of its own, and keeps the keys", async () => {
      const seen: (string | null)[] = []
      const next = (_: unknown, version: string | null) => {
        seen.push(version)
        return { x: seen.length }
      }
      await service.change("v", next)
      await service.save("v", { x: 9 }, { key: "secret" })
      await service.change("v", next)
      await service.change("v", next)
      expect(seen[0]).toBeNull()
      expect(new Set(seen).size).toBe(3)
      expect((await service.read("v"))?.secrets).toEqual({ key: "secret" })
    })

    it("writes nothing when the change is refused", async () => {
      await service.change("r", () => ({ a: 1 }))
      await expect(service.change("r", () => { throw new Error("no") })).rejects.toThrow("no")
      expect(await valueOf("r")).toEqual({ a: 1 })
    })
  },
})
