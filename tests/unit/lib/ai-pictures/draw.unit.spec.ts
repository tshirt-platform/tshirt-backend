const storage = { put: jest.fn() }
const getDesignStorage = jest.fn()
jest.mock("../../../../src/lib/design-storage/current", () => ({ getDesignStorage: () => getDesignStorage(), readDesignFile: jest.fn() }))

import { drawPictures } from "../../../../src/lib/ai-pictures/draw"
import { PictureError, type PictureProvider } from "../../../../src/lib/ai-pictures/provider"
import { flowerPng } from "../../../../src/lib/ai-pictures/stand-in-png"
import type { Job } from "../../../../src/modules/ai-picture/service"

const PNG = flowerPng(512, 5, [1, 2, 3])
const job = { id: "aipic_1", visitor: "v" } as Job
const finish = jest.fn()
const logger = { warn: jest.fn(), error: jest.fn() }
const scope = { resolve: (name: string) => (name === "logger" ? logger : { finish }) } as never
const draw = jest.fn()
const provider = { id: "x", draw } as unknown as PictureProvider
const ready = { provider, key: "sk-very-secret", quality: { id: "q", label: "q", usd: 1, pixels: 512 } }
const run = () => drawPictures(scope, job, ready, { prompt: "p", count: 2 })

beforeEach(() => {
  jest.resetAllMocks()
  getDesignStorage.mockResolvedValue(storage)
  finish.mockResolvedValue(true)
})

describe("drawPictures", () => {
  it("stores what came back under names nobody can guess", async () => {
    draw.mockResolvedValue({ pictures: [PNG, PNG], charged: 2 })
    await run()
    const [{ files, charged }] = [finish.mock.calls[0][1]]
    expect(charged).toBe(2)
    expect(new Set(files).size).toBe(2)
    for (const f of files) expect(f).toMatch(/^ai-pictures\/[0-9a-f-]{36}\.png$/)
  })

  it("keeps the good picture when the other is broken", async () => {
    draw.mockResolvedValue({ pictures: [Buffer.from("junk"), PNG], charged: 2 })
    await run()
    expect(finish.mock.calls[0][1]).toEqual({ files: [expect.any(String)], charged: 2 })
  })

  it("does not spend anything when there is nowhere to keep a picture", async () => {
    getDesignStorage.mockRejectedValue(new Error("no storage"))
    await run()
    expect(draw).not.toHaveBeenCalled()
    expect(finish).toHaveBeenCalledWith("aipic_1", { failure: "storage", charged: 0 })
  })

  it("counts a failure as charged unless the service is sure it was not", async () => {
    draw.mockRejectedValueOnce(new Error("socket hang up")).mockRejectedValueOnce(new PictureError("refused", "no", 0))
    await run()
    await run()
    expect(finish.mock.calls.map((c) => c[1])).toEqual([{ failure: "failed", charged: 2 }, { failure: "refused", charged: 0 }])
  })

  it("never takes more pictures or money than was reserved", async () => {
    draw.mockResolvedValue({ pictures: [PNG, PNG, PNG], charged: 9 })
    await run()
    expect(finish.mock.calls[0][1]).toEqual({ files: [expect.any(String), expect.any(String)], charged: 2 })
  })

  it("does not throw when even the result cannot be written down", async () => {
    draw.mockResolvedValue({ pictures: [PNG], charged: 1 })
    finish.mockRejectedValue(new Error("database away"))
    await expect(run()).resolves.toBeUndefined()
    expect(logger.error).toHaveBeenCalled()
  })
})
