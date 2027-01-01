import { openAi } from "../../../../src/lib/ai-pictures/openai"
import { PictureError } from "../../../../src/lib/ai-pictures/provider"

const fetchMock = jest.fn()
const realFetch = global.fetch
beforeAll(() => { global.fetch = fetchMock })
afterAll(() => { global.fetch = realFetch })
beforeEach(() => fetchMock.mockReset())

const order = (signal = new AbortController().signal) =>
  ({ prompt: "cat", count: 2, quality: openAi.qualities[0], customer: "hash", signal })
const failed = (status: number, error: object) => fetchMock.mockResolvedValue(Response.json({ error }, { status }))
const errorOf = async (work: Promise<unknown>) => {
  const e = await work.then(() => null, (x: unknown) => x)
  if (!(e instanceof PictureError)) throw new Error("expected a PictureError")
  return { failure: e.failure, charged: e.charged }
}

describe("OpenAI", () => {
  it("asks for small clear pictures, with what decides the price set here", async () => {
    fetchMock.mockResolvedValue(Response.json({ data: [{ b64_json: "QQ==" }, { b64_json: "Qg==" }] }))
    expect(await openAi.draw("sk-key", order())).toEqual({ pictures: [Buffer.from("A"), Buffer.from("B")], charged: 2 })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("https://api.openai.com/v1/images/generations")
    expect(init.headers.Authorization).toBe("Bearer sk-key")
    expect(JSON.parse(init.body)).toMatchObject({
      n: 2, size: "1024x1024", quality: "low", background: "transparent", output_format: "png", safety_identifier: "hash",
    })
  })

  it.each([
    ["a refused description", 400, { code: "moderation_blocked", moderation_details: { moderation_stage: "input" } }, "refused", 0],
    ["a withheld picture", 400, { code: "moderation_blocked", moderation_details: { moderation_stage: "output" } }, "refused", undefined],
    ["too many requests", 429, { code: "rate_limit_exceeded", type: "requests" }, "busy", 0],
    ["an empty account", 429, { code: null, type: "insufficient_quota" }, "no_credit", 0],
    ["a spending limit", 429, { code: "project_spend_limit_exceeded" }, "no_credit", 0],
    ["a hard limit", 400, { code: "billing_hard_limit_reached" }, "no_credit", 0],
    ["a wrong key", 401, { code: "invalid_api_key" }, "bad_key", 0],
    ["a key without rights", 403, {}, "bad_key", 0],
    ["an overloaded service", 503, { code: "server_is_overloaded" }, "busy", undefined],
    ["a broken service", 500, {}, "failed", undefined],
    ["a wrong request", 400, { code: "invalid_value" }, "failed", 0],
  ])("knows %s", async (_, status, error, failure, charged) => {
    failed(status, { message: "why", ...error })
    expect(await errorOf(openAi.draw("sk-key", order()))).toEqual({ failure, charged })
  })

  it("counts pictures in full when it cannot know whether they were drawn", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"))
    expect(await errorOf(openAi.draw("k", order()))).toEqual({ failure: "failed", charged: undefined })
    expect(await errorOf(openAi.draw("k", order(AbortSignal.abort())))).toEqual({ failure: "timeout", charged: undefined })
    fetchMock.mockResolvedValue(Response.json({ data: [{}] }))
    expect(await errorOf(openAi.draw("k", order()))).toEqual({ failure: "failed", charged: undefined })
  })

  it("survives an error page that is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 502 }))
    expect(await errorOf(openAi.draw("k", order()))).toEqual({ failure: "failed", charged: undefined })
  })

  it("tries a key without drawing", async () => {
    fetchMock.mockResolvedValue(Response.json({ id: "x" }))
    await openAi.check("sk-key", new AbortController().signal)
    expect(fetchMock.mock.calls[0][0]).toContain("/v1/models/")
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "GET", body: undefined })
  })
})
