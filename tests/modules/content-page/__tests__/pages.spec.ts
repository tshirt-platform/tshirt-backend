import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { OutdatedError } from "../../../../src/lib/outdated"
import ContentPage from "../../../../src/modules/content-page/models/content-page"
import type ContentPageService from "../../../../src/modules/content-page/service"
import { SlugTakenError, versionOfPage, type ContentPageData } from "../../../../src/modules/content-page/service"

const page = (slug: string): ContentPageData => ({ slug, title: slug, body: "x", published: true, in_footer: true, seo_title: "", seo_description: "" })

jest.setTimeout(60_000)

moduleIntegrationTestRunner<ContentPageService>({
  moduleName: "contentPage",
  resolve: "./src/modules/content-page",
  moduleModels: [ContentPage],
  testSuite: ({ service }) => {
    it("gives an address to one page only, also when asked twice at once", async () => {
      const all = await Promise.allSettled([service.add(page("a")), service.add(page("a"))])
      expect(all.filter((r) => r.status === "fulfilled")).toHaveLength(1)
      expect(all.find((r) => r.status === "rejected")).toMatchObject({ reason: expect.any(SlugTakenError) })
    })

    it("refuses a change made from an old version, and frees the address of a deleted page", async () => {
      const row = await service.add(page("a"))
      const version = versionOfPage(row)
      const next = await service.revise(row.id, version, { title: "mới" })
      await expect(service.revise(row.id, version, { title: "khác" })).rejects.toBeInstanceOf(OutdatedError)
      expect(next?.body).toBe("x")
      await service.softDeleteContentPages([row.id])
      await expect(service.add(page("a"))).resolves.toBeTruthy()
    })

    it("moves pages without counting that as a change", async () => {
      const [a, b] = [await service.add(page("a")), await service.add(page("b"))]
      const before = await service.find({ id: a.id })
      await service.reorder([b.id, "gone"])
      const rows = await service.listInOrder()
      expect(rows.map((r) => r.slug)).toEqual(["b", "a"])
      expect(rows[1].updated_at).toEqual(before?.updated_at)
      expect(versionOfPage(rows[0])).toBe(versionOfPage(b))
    })
  },
})
