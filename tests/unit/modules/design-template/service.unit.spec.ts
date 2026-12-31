import type { ExecArgs } from "@medusajs/framework/types"
import DesignTemplateService from "../../../../src/modules/design-template/service"
import seed from "../../../../src/migration-scripts/seed-design-templates"
import { STARTERS } from "../../../../src/lib/design-templates/starters"

type Row = { id: string; rank: number }

/** The real ordering on top of a list in memory */
function shop(ids: string[]) {
  let rows: Row[] = ids.map((id, rank) => ({ id, rank }))
  const service = Object.create(DesignTemplateService.prototype) as DesignTemplateService
  const updated = jest.fn(async (changes: Row[]) => {
    rows = rows.map((r) => ({ ...r, ...changes.find((c) => c.id === r.id) }))
  })
  Object.assign(service, {
    listDesignTemplates: async () => [...rows].sort((a, b) => a.rank - b.rank),
    createDesignTemplates: async (data: { rank: number }) => {
      const made = { ...data, id: "new" }
      rows.push(made)
      return made
    },
    updateDesignTemplates: updated,
  })
  return { service, updated, order: async () => (await service.listInOrder()).map((t) => t.id) }
}
const data = {} as Parameters<DesignTemplateService["addAfter"]>[0]

describe("the order of templates", () => {
  it("puts a copy right after the one it was made from, and anything else first", async () => {
    const a = shop(["a", "b", "c"])
    await a.service.addAfter(data, "b")
    expect(await a.order()).toEqual(["a", "b", "new", "c"])
    const b = shop(["a", "b"])
    await b.service.addAfter(data, null)
    expect(await b.order()).toEqual(["new", "a", "b"])
    const c = shop(["a", "b"])
    await c.service.addAfter(data, "deleted-meanwhile")
    expect(await c.order()).toEqual(["new", "a", "b"])
  })

  it("keeps templates the request did not know about, and ignores unknown and repeated ones", async () => {
    const s = shop(["a", "b", "c", "d"])
    await s.service.reorder(["c", "ghost", "a", "c"])
    expect(await s.order()).toEqual(["c", "a", "b", "d"])
  })

  it("writes nothing when nothing moved", async () => {
    const s = shop(["a", "b"])
    await s.service.reorder(["a", "b"])
    expect(s.updated).not.toHaveBeenCalled()
  })
})

describe("the templates a shop starts with", () => {
  const run = async (known: string[]) => {
    const templates = { listDesignTemplates: jest.fn(async () => known.map((id) => ({ id }))), createDesignTemplates: jest.fn() }
    const container = { resolve: (name: string) => (name === "logger" ? { info: jest.fn() } : templates) }
    await seed({ container } as unknown as ExecArgs)
    return templates
  }

  it("are all added to a shop that has none", async () => {
    const { createDesignTemplates } = await run([])
    expect(createDesignTemplates.mock.calls[0][0]).toHaveLength(STARTERS.length)
  })

  it("do not come back once deleted, since deleted rows are looked at too", async () => {
    const templates = await run(STARTERS.map((s) => s.id))
    expect(templates.listDesignTemplates).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ withDeleted: true }))
    expect(templates.createDesignTemplates).not.toHaveBeenCalled()
  })
})
