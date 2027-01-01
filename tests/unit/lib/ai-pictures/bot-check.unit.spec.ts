import { isPerson } from "../../../../src/lib/ai-pictures/bot-check"

const fetchMock = jest.fn()
const warn = jest.fn()
const realFetch = global.fetch
beforeAll(() => { global.fetch = fetchMock })
afterAll(() => { global.fetch = realFetch })
beforeEach(() => jest.resetAllMocks())

describe("the bot check", () => {
  it("takes Cloudflare's word for it", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ success: true }))
      .mockResolvedValueOnce(Response.json({ success: false, "error-codes": ["timeout-or-duplicate"] }))
    expect(await isPerson("s", "t", warn)).toBe(true)
    expect(await isPerson("s", "t", warn)).toBe(false)
    expect(String(fetchMock.mock.calls[0][1].body)).toBe("secret=s&response=t")
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("timeout-or-duplicate"))
  })

  it("refuses a request without a token, without asking", async () => {
    expect(await isPerson("s", undefined, warn)).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("does not shut customers out when the check itself is broken, and says so", async () => {
    fetchMock.mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce(Response.json({ success: false, "error-codes": ["invalid-input-secret"] }))
      .mockResolvedValueOnce(Response.json({ success: false, "error-codes": ["internal-error"] }))
    expect(await isPerson("s", "t", warn)).toBe(true)
    expect(await isPerson("s", "t", warn)).toBe(true)
    expect(await isPerson("s", "t", warn)).toBe(true)
    expect(warn).toHaveBeenCalledTimes(3)
  })
})
