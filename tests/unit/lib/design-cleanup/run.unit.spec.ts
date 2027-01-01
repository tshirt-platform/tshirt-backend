import type { MedusaContainer } from "@medusajs/framework/types"
import type { FileStore, StoredFile } from "../../../../src/lib/design-storage"
import { DesignList, keepMentioned, oldEnough } from "../../../../src/lib/design-cleanup/plan"
import { findUnused } from "../../../../src/lib/design-cleanup/run"

const DAY = 24 * 3600_000
const NOW = Date.parse("2026-05-20T00:00:00Z")
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`
const file = (n: number, name: string, days: number | null): StoredFile => ({
  key: `designs/${id(n)}/${name}`, size: 10, modified: days === null ? null : new Date(NOW - days * DAY),
})
const ordered = (n: number, days: number | null) => ["front.png", "front.json", "front.jpg"].map((f) => file(n, f, days))

const store = (files: StoredFile[], broken = false): FileStore => ({
  async *browse() {
    yield* files
    if (broken) throw new Error("AccessDenied")
  },
}) as Partial<FileStore> as FileStore

/** Answers each table with its rows, in the pages the real database would give */
function database(tables: Record<string, string[]>, orders = true, broken?: string): MedusaContainer {
  const raw = async (sql: string, [after]: string[] = []) => {
    if (sql.startsWith("select 1 from print_job")) return { rows: orders ? [{}] : [] }
    const table = / from "?([a-z_]+)"? t /.exec(sql)?.[1] ?? ""
    if (table === broken) throw new Error("relation is gone")
    const rows = (tables[table] ?? []).map((said, i) => ({ id: String(i + 1).padStart(6, "0"), said }))
    return { rows: rows.filter((r) => r.id > after).slice(0, 1000) }
  }
  return { resolve: () => ({ raw }) } as unknown as MedusaContainer
}
const unusedIds = async (files: StoredFile[], db: MedusaContainer, days = 30) =>
  (await findUnused(db, [store(files)], days, NOW)).unused.map((d) => d.id)

describe("designs nobody needs", () => {
  it("finds the old ones, and leaves those of the last days", async () => {
    expect(await unusedIds([...ordered(1, 40), ...ordered(2, 29)], database({}))).toEqual([id(1)])
  })
  it.each(["order", "order_line_item", "order_item", "order_change_action", "print_job", "cart", "cart_line_item"])("keeps what %s mentions", async (table) => {
    const said = JSON.stringify({ designs: [{ side: "front", png_url: `https://old.example/designs/${id(1)}/front.png` }] })
    expect(await unusedIds([...ordered(1, 400), ...ordered(2, 400)], database({ [table]: [said] }))).toEqual([id(2)])
  })
  it("reads past the first page", async () => {
    const many = [...Array.from({ length: 1500 }, () => "{}"), `"${id(1)}"`]
    expect(await unusedIds(ordered(1, 400), database({ cart_line_item: many }))).toEqual([])
  })
  it("removes nothing when a table or a place cannot be read", async () => {
    await expect(unusedIds(ordered(1, 400), database({}, true, "print_job"))).rejects.toThrow("gone")
    await expect(findUnused(database({}), [store(ordered(1, 400)), store([], true)], 30, NOW)).rejects.toThrow("AccessDenied")
  })
  it("does not touch a bucket this database knows nothing of", async () => {
    await expect(unusedIds(ordered(1, 400), database({}, false))).rejects.toThrow("Chưa xóa gì")
  })
})

describe("the age of a design", () => {
  const of = (...files: StoredFile[]) => {
    const list = new DesignList()
    files.forEach((f, place) => list.add(place, f))
    return [...list.designs.values()]
  }
  it("is that of its newest file, in any place", () => {
    const [design] = of(file(1, "front.png", 400), file(1, "front.jpg", 400), file(1, "back.png", 3))
    expect(oldEnough(design, 30, NOW)).toBe(false)
  })
  it("is unknown as soon as one file does not say", () => {
    expect(oldEnough(of(file(1, "front.jpg", 400), file(1, "front.png", null), file(1, "front.json", 400))[0], 30, NOW)).toBe(false)
  })
  it("counts longer for a draft, and never less than a week", () => {
    const draft = (days: number) => of(file(1, "front.png", days), file(1, "front.json", days))[0]
    expect([draft(60), draft(91)].map((d) => oldEnough(d, 30, NOW))).toEqual([false, true])
    expect(oldEnough(of(file(1, "front.jpg", 6))[0], 0, NOW)).toBe(false)
  })
  it("leaves alone everything that is not exactly a design file", () => {
    const keys = ["designs/readme.txt", `designs/${id(1)}/notes.png`, `designs/${id(1)}/front.png/x`, "uploads/a.png", "designs/../front.png"]
    expect(of(...keys.map((key) => ({ key, size: 1, modified: new Date(0) })))).toEqual([])
  })
})

describe("mentions", () => {
  it.each([`designs%2F${id(1)}%2Ffront.png`, `{\\"a\\":\\"\\n${id(1)}\\"}`, `x${id(1)}y`])("are seen in %s", (text) => {
    const set = new Set([id(1)])
    expect(keepMentioned(set, text)).toBe(1)
    expect(set.size).toBe(0)
  })
  it("do not reach further than the design", () => {
    const set = new Set([id(1), "short-id-1"])
    keepMentioned(set, `${id(2)} short-id-12`)
    expect(set.size).toBe(2)
  })
})
