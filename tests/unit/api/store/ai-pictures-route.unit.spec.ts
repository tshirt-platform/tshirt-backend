const loadSettings = jest.fn()
const claim = jest.fn()
const find = jest.fn()
jest.mock("../../../../src/lib/ai-pictures/deps", () => ({
  loadSettings: () => loadSettings(), pictureJobs: () => ({ claim, find }), addressMark: (a: string) => `mark:${a}`,
}))
const drawPictures = jest.fn()
jest.mock("../../../../src/lib/ai-pictures/draw", () => ({ drawPictures: (...a: unknown[]) => drawPictures(...a) }))
const readPicture = jest.fn()
jest.mock("../../../../src/lib/ai-pictures/files", () => ({ readPicture: (k: string) => readPicture(k) }))

import { GET, POST } from "../../../../src/api/store/ai-pictures/route"
import { GET as GET_PICTURE } from "../../../../src/api/store/ai-pictures/[id]/[index]/route"

const UUID = "3f0c5f0e-8a53-4f0f-9a35-0f5c1a6b7d21"
const body = { request_key: UUID, visitor: UUID, prompt: "mèo phi hành gia", cloth: "light" }
const settings = { enabled: true, per_request: 2, shop_daily: 100, customer_daily: 5 }
const ready = { provider: { id: "stand-in" }, quality: { id: "large" }, key: "sk-very-secret" }
const job = { id: "aipic_1", status: "running", files: null, failure: null, created_at: new Date() }

const makeRes = () => ({ setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis(), send: jest.fn().mockReturnThis() })
const post = async (b: unknown) => {
  const res = makeRes()
  await POST({ body: b, ip: "1.2.3.4", scope: { resolve: () => ({ error: jest.fn() }) } } as never, res as never)
  return res
}

beforeEach(() => {
  jest.resetAllMocks()
  loadSettings.mockResolvedValue({ settings, ready })
  claim.mockResolvedValue({ job, fresh: true })
  drawPictures.mockResolvedValue(undefined)
})

describe("/store/ai-pictures", () => {
  it("tells whether the tool is there, and nothing about the service", async () => {
    const res = makeRes()
    await GET({} as never, res as never)
    expect(res.json).toHaveBeenCalledWith({ offered: true, per_request: 2 })
  })

  it("starts drawing and answers before it is done", async () => {
    const res = await post(body)
    expect(res.status).toHaveBeenCalledWith(202)
    expect(claim.mock.calls[0][0]).toMatchObject({ address: "mark:1.2.3.4", count: 2, prompt: body.prompt })
    expect(drawPictures).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(res.json.mock.calls)).not.toContain("secret")
  })

  it("does not draw again for a repeated click", async () => {
    claim.mockResolvedValue({ job, fresh: false })
    const res = await post(body)
    expect(res.status).toHaveBeenCalledWith(202)
    expect(drawPictures).not.toHaveBeenCalled()
  })

  it.each([
    ["a brand", { ...body, prompt: "logo Nike" }, 400],
    ["an empty description", { ...body, prompt: "" }, 400],
    ["no body", undefined, 400],
  ])("refuses %s before anything is counted", async (_, b, status) => {
    const res = await post(b)
    expect(res.status).toHaveBeenCalledWith(status)
    expect(claim).not.toHaveBeenCalled()
  })

  it("is closed while it is not set up", async () => {
    loadSettings.mockResolvedValue({ settings, ready: null })
    expect((await post(body)).status).toHaveBeenCalledWith(503)
    expect(claim).not.toHaveBeenCalled()
  })

  it("says in Vietnamese that a limit is reached", async () => {
    claim.mockResolvedValue({ refusal: "shop_limit" })
    const res = await post(body)
    expect(res.status).toHaveBeenCalledWith(429)
    expect(res.json.mock.calls[0][0].message).toMatch(/hết lượt/)
    expect(drawPictures).not.toHaveBeenCalled()
  })
})

describe("/store/ai-pictures/:id/:index", () => {
  const get = async (index: string) => {
    const res = makeRes()
    await GET_PICTURE({ params: { id: "aipic_1", index }, scope: { resolve: () => ({ error: jest.fn() }) } } as never, res as never)
    return res
  }
  it("sends a picture of the job, and only those", async () => {
    find.mockResolvedValue({ ...job, status: "done", files: ["ai-pictures/a.png"] })
    readPicture.mockResolvedValue(Buffer.from("png"))
    expect((await get("0")).send).toHaveBeenCalledWith(Buffer.from("png"))
    for (const bad of ["1", "x", "-1", "__proto__"]) expect((await get(bad)).status).toHaveBeenCalledWith(404)
  })
  it("does not send one that may not be stored yet", async () => {
    find.mockResolvedValue({ ...job, status: "failed", files: ["ai-pictures/a.png"] })
    expect((await get("0")).status).toHaveBeenCalledWith(404)
    expect(readPicture).not.toHaveBeenCalled()
  })
  it("stops an address that downloads without end", async () => {
    find.mockResolvedValue(null)
    for (let i = 0; i < 300; i++) await get("0")
    expect((await get("0")).status).toHaveBeenCalledWith(429)
  })
})
