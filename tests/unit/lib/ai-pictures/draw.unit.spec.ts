const remove = jest.fn()
const storage = { put: jest.fn(), plan: { source: "admin", locked: false }, stores: [{ address: "https://bucket", remove }] }
const getDesignStorage = jest.fn()
jest.mock("../../../../src/lib/design-storage/current", () => ({ getDesignStorage: () => getDesignStorage(), readDesignFile: jest.fn() }))

import { planStorage } from "../../../../src/lib/design-storage/plan"
import { ShopStorage } from "../../../../src/lib/design-storage/shop-storage"
import { drawPictures } from "../../../../src/lib/ai-pictures/draw"
import { PictureError, type PictureProvider } from "../../../../src/lib/ai-pictures/provider"
import { flowerPng } from "../../../../src/lib/ai-pictures/stand-in-png"
import type { Job } from "../../../../src/modules/ai-picture/service"

const PNG = flowerPng(512, 5, [1, 2, 3])
const job = { id: "aipic_1", visitor: "v" } as Job
const finish = jest.fn()
const noteFiles = jest.fn()
const logger = { warn: jest.fn(), error: jest.fn() }
const scope = { resolve: (name: string) => (name === "logger" ? logger : { finish, noteFiles }) } as never
const draw = jest.fn()
const provider = { id: "x", draw } as unknown as PictureProvider
const ready = { provider, key: "sk-very-secret", quality: { id: "q", label: "q", usd: 1, pixels: 512 } }
const run = () => drawPictures(scope, job, ready, { prompt: "p", count: 2 }, [0, 0])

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

  it.each([
    ["none is set up", () => getDesignStorage.mockResolvedValue(new ShopStorage(planStorage(null, { NODE_ENV: "production" })))],
    ["its settings cannot be read", () => getDesignStorage.mockRejectedValue(new Error("database away"))],
  ])("does not spend anything on a picture with nowhere to go: %s", async (_, arrange) => {
    arrange()
    await run()
    expect(draw).not.toHaveBeenCalled()
    expect(finish).toHaveBeenCalledWith("aipic_1", { failure: "storage", charged: 0 })
  })

  it("notes the names before anything is stored, so a crash leaves nothing behind unseen", async () => {
    draw.mockResolvedValue({ pictures: [PNG, PNG], charged: 2 })
    storage.put.mockImplementation(async () => expect(noteFiles).toHaveBeenCalledTimes(1))
    await run()
    expect(noteFiles.mock.calls[0][1]).toEqual(storage.put.mock.calls.map((c) => c[0]))
    expect(finish.mock.calls[0][1].files).toEqual(noteFiles.mock.calls[0][1])
  })

  it("stores all at once, and keeps what could be stored", async () => {
    draw.mockResolvedValue({ pictures: [PNG, PNG], charged: 2 })
    let open = 0
    let most = 0
    storage.put.mockImplementation(async () => {
      most = Math.max(most, ++open)
      await new Promise((done) => setTimeout(done, 5))
      open -= 1
      if (storage.put.mock.calls.length === 2 && open === 1) throw new Error("slow down")
    })
    await run()
    expect(most).toBe(2)
    expect(finish.mock.calls[0][1]).toEqual({ files: [expect.any(String)], charged: 2 })
  })

  it("removes an upload that reported an error, unless nothing was stored", async () => {
    draw.mockResolvedValue({ pictures: [PNG, PNG], charged: 2 })
    storage.put.mockRejectedValueOnce(new Error("timeout"))
    remove.mockRejectedValue(new Error("still away"))
    await run()
    const [lost, good] = noteFiles.mock.calls[0][1]
    expect(remove.mock.calls).toEqual([[lost]])
    expect(finish.mock.calls[0][1].files).toEqual([good])

    remove.mockClear()
    storage.put.mockRejectedValue(new Error("timeout"))
    await run()
    expect(remove).not.toHaveBeenCalled()
    expect(finish.mock.calls[1][1]).toEqual({ failure: "storage", charged: 2 })
  })

  it("writes the ending again after a hiccup, without drawing again", async () => {
    draw.mockResolvedValue({ pictures: [PNG], charged: 1 })
    finish.mockRejectedValueOnce(new Error("hiccup")).mockRejectedValueOnce(new Error("hiccup"))
    await run()
    expect(finish).toHaveBeenCalledTimes(3)
    expect(draw).toHaveBeenCalledTimes(1)
    expect(logger.error).not.toHaveBeenCalled()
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
