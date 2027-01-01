const inUse = { address: "https://new", remove: jest.fn() }
const dead = { address: "https://old", remove: jest.fn() }
const disk = { address: "http://disk", remove: jest.fn() }
const plan = { locked: false }
jest.mock("../../../../src/lib/design-storage/current", () => ({
  getDesignStorage: async () => ({ stores: [inUse, dead, disk], plan }), readDesignFile: jest.fn(),
}))

import { clearOldPictures } from "../../../../src/lib/ai-pictures/clear"

const key = (n: number) => `ai-pictures/00000000-0000-4000-8000-${String(n).padStart(12, "0")}.png`
const row = (n: number, files: string[] | null = [key(n)]) => ({ id: `job-${String(n).padStart(4, "0")}`, files })
let rows: ReturnType<typeof row>[] = []
const forget = jest.fn()
const jobs = {
  forget,
  listStale: async (_: Date, take: number, after: string) => rows.filter((r) => r.id > after).slice(0, take),
}
const scope = { resolve: () => jobs } as never
const warn = jest.fn()
const forgotten = () => forget.mock.calls.flatMap(([ids]) => ids as string[])

beforeEach(() => {
  jest.resetAllMocks()
  plan.locked = false
  for (const s of [inUse, dead, disk]) s.remove.mockResolvedValue(undefined)
})

describe("clearOldPictures", () => {
  it("forgets people although a former bucket is gone, and says so once", async () => {
    rows = [row(1, [key(1), key(2)]), row(2, null), row(3)]
    dead.remove.mockRejectedValue(new Error("key revoked"))
    expect(await clearOldPictures(scope, warn)).toBe(3)
    expect(forgotten()).toEqual(["job-0001", "job-0002", "job-0003"])
    expect(inUse.remove.mock.calls.map(([k]) => k)).toEqual([key(1), key(2), key(3)])
    expect(disk.remove).toHaveBeenCalledTimes(3)
    expect(warn.mock.calls).toEqual([[expect.stringContaining("https://old: key revoked")]])
  })

  it("keeps a job whose pictures are still in the storage in use", async () => {
    rows = [row(1), row(2)]
    inUse.remove.mockRejectedValueOnce(new Error("busy"))
    expect(await clearOldPictures(scope, warn)).toBe(1)
    expect(forgotten()).toEqual(["job-0002"])
  })

  it("keeps everything while the keys of the chosen bucket cannot be read", async () => {
    rows = [row(1), row(2, null)]
    plan.locked = true
    expect(await clearOldPictures(scope, warn)).toBe(1)
    expect(forgotten()).toEqual(["job-0002"])
    expect(inUse.remove).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it("gets past a full page of failures", async () => {
    rows = Array.from({ length: 450 }, (_, i) => row(i))
    inUse.remove.mockImplementation(async (k: string) => {
      if (k < key(250)) throw new Error("locked")
    })
    expect(await clearOldPictures(scope, warn)).toBe(200)
    expect(forgotten()[0]).toBe("job-0250")
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
