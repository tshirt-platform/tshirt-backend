import { pictureProblem } from "../../../../src/lib/ai-pictures/files"
import { brandIn, printPrompt, requestSchema } from "../../../../src/lib/ai-pictures/prompt"
import { providers } from "../../../../src/lib/ai-pictures/providers"
import { dayStart, monthStart, networkDaily, readSettings, readyOf } from "../../../../src/lib/ai-pictures/settings"
import { flowerPng } from "../../../../src/lib/ai-pictures/stand-in-png"
import { viewJob } from "../../../../src/lib/ai-pictures/view"
import type { Job } from "../../../../src/modules/ai-picture/service"

const UUID = "3f0c5f0e-8a53-4f0f-9a35-0f5c1a6b7d21"
const order = { request_key: UUID, visitor: UUID, prompt: "mèo phi hành gia", cloth: "dark" }

describe("what a customer may ask for", () => {
  it("tidies the description and limits its length", () => {
    expect(requestSchema.parse({ ...order, prompt: "  mèo\n\n\u200bcon  " }).prompt).toBe("mèo con")
    expect(requestSchema.safeParse({ ...order, prompt: " a " }).success).toBe(false)
    expect(requestSchema.safeParse({ ...order, prompt: "a".repeat(301) }).success).toBe(false)
    expect(requestSchema.safeParse({ ...order, visitor: "me" }).success).toBe(false)
  })

  it("knows brands with and without accents, and leaves everyday words alone", () => {
    expect(brandIn("áo NIKE cho tôi")).toBe("nike")
    expect(brandIn("Pokémon lửa")).toBe("pokemon")
    for (const fine of ["quả táo và con báo puma", "con mèo diorama", "bảy viên ngọc", "chuột đội mũ"]) expect(brandIn(fine)).toBeNull()
  })

  it("keeps the description inside its quotes and asks for a print", () => {
    const text = printPrompt({ prompt: 'mèo" và "chó', cloth: "dark" })
    expect(text).toContain(`"mèo' và 'chó"`)
    expect(text).toMatch(/Transparent background/)
    expect(text).toMatch(/No letters/)
    expect(text).toMatch(/dark cloth/)
  })
})

describe("what a service sends back", () => {
  const good = flowerPng(512, 5, [255, 0, 0])
  it("takes a whole PNG with transparency", () => expect(pictureProblem(good)).toBeNull())
  it.each([
    ["cut off", good.subarray(0, good.length - 20), /cut off/],
    ["small", flowerPng(64, 5, [255, 0, 0]), /64 x 64/],
    ["not a picture", Buffer.from("<html>nope</html>"), /not a PNG/],
    ["without transparency", Buffer.from(good).fill(2, 25, 26), /transparency/],
  ])("refuses one that is %s", (_, bytes, why) => expect(pictureProblem(bytes)).toMatch(why))
})

describe("settings", () => {
  const saved = { enabled: true, provider: "stand-in", quality: "small", per_request: 9, shop_daily: -1 }
  it("fall back to safe numbers", () => expect(readSettings(saved)).toMatchObject({ per_request: 4, shop_daily: 100, customer_daily: 3, bot_site_key: "" }))
  it("keep one network from using up the shop's day, without going below one customer", () => {
    const settings = { ...readSettings({}), per_request: 2, customer_daily: 3 }
    expect(networkDaily({ ...settings, shop_daily: 100 })).toBe(30)
    expect(networkDaily({ ...settings, shop_daily: 10 })).toBe(6)
  })
  it("offer the tool only when on, known and with a key of that service", () => {
    const settings = readSettings(saved)
    expect(readyOf(settings, { "stand-in_key": "0123456789" })).toMatchObject({ quality: { id: "small" } })
    expect(readyOf(settings, { other_key: "0123456789" })).toBeNull()
    expect(readyOf({ ...settings, enabled: false }, { "stand-in_key": "0123456789" })).toBeNull()
    expect(readyOf({ ...settings, provider: "gone" }, { gone_key: "0123456789" })).toBeNull()
  })
  it("never offers the stand-in to real customers", () => {
    expect(providers({ NODE_ENV: "production" }).map((p) => p.id)).toEqual(["openai"])
  })
  it("counts days and months in Vietnam", () => {
    expect(dayStart(new Date("2026-12-31T17:30:00Z")).toISOString()).toBe("2026-12-31T17:00:00.000Z")
    expect(dayStart(new Date("2026-12-31T16:30:00Z")).toISOString()).toBe("2026-12-30T17:00:00.000Z")
    expect(monthStart(new Date("2026-12-31T17:30:00Z")).toISOString()).toBe("2026-12-31T17:00:00.000Z")
  })
})

describe("viewJob", () => {
  const job = { id: "a", status: "running", failure: null, files: null, created_at: new Date(0), prompt: "secret" } as unknown as Job
  it("waits, then gives up on a job whose server went away", () => {
    expect(viewJob(job, 60_000)).toEqual({ id: "a", status: "running", pictures: 0, message: null, code: null })
    expect(viewJob(job, 6 * 60_000)).toMatchObject({ status: "failed", message: expect.stringContaining("thử lại"), code: "ai_failed" })
  })
  it("says how many pictures there are and nothing about what was asked", () => {
    expect(viewJob({ ...job, status: "done", files: ["x", "y"] })).toEqual({ id: "a", status: "done", pictures: 2, message: null, code: null })
  })
})
