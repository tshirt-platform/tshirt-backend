const change = jest.fn()
const listShopSettings = jest.fn()
const find = jest.fn()
const listInOrder = jest.fn()
const loadCatalog = jest.fn()
jest.mock("../../../../src/lib/site/texts-catalog", () => ({ ...jest.requireActual("../../../../src/lib/site/texts-catalog"), loadCatalog: () => loadCatalog() }))

import { PUT as PUT_GROUP } from "../../../../src/api/admin/site/[group]/route"
import { GET as GET_TEXTS, PUT as PUT_TEXTS } from "../../../../src/api/admin/site/texts/route"
import { GET as GET_PAGE } from "../../../../src/api/store/pages/[slug]/route"
import { GET as GET_SITE } from "../../../../src/api/store/site/route"
import { SITE_DEFAULTS } from "../../../../src/lib/site/defaults"

const scope = { resolve: () => ({ change, listShopSettings, find, listInOrder }) }
const run = async (handler: (req: never, res: never) => Promise<void>, req: object) => {
  const res = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() }
  await handler({ params: {}, scope, ...req } as never, res as never)
  return { status: res.status.mock.calls[0]?.[0] ?? 200, body: res.json.mock.calls[0][0] }
}
const saved = new Date("2027-01-01T00:00:00Z")

beforeEach(() => {
  jest.resetAllMocks()
  listShopSettings.mockResolvedValue([])
  listInOrder.mockResolvedValue([])
  change.mockImplementation(async (_: string, next: (v: unknown, version: string | null) => unknown) => next({ cart: "cũ" }, saved.toISOString()))
})

describe("/store/site and /store/pages/:slug", () => {
  it("answers the defaults for a shop that saved nothing", async () => {
    const { body } = await run(GET_SITE, {})
    expect(body.site).toEqual({ ...SITE_DEFAULTS, announcement: null, delivery: SITE_DEFAULTS.delivery.promised, texts: {}, pages: [] })
    expect(listInOrder).toHaveBeenCalledWith({ published: true })
  })

  it("only finds published pages", async () => {
    find.mockResolvedValue(null)
    expect((await run(GET_PAGE, { params: { slug: "nhap" } })).status).toBe(404)
    expect(find).toHaveBeenCalledWith({ slug: "nhap", published: true })
  })
})

describe("PUT /admin/site/:group", () => {
  const value = SITE_DEFAULTS.status

  it("saves one group only", async () => {
    expect((await run(PUT_GROUP, { params: { group: "status" }, body: { value, version: saved.toISOString() } })).status).toBe(200)
    expect(change.mock.calls.map(([key]) => key)).toEqual(["site_status"])
  })

  it("refuses a form that was opened before someone else saved", async () => {
    expect((await run(PUT_GROUP, { params: { group: "status" }, body: { value, version: null } })).status).toBe(409)
  })

  it("refuses unknown groups and bad values before touching anything", async () => {
    expect((await run(PUT_GROUP, { params: { group: "constructor" }, body: { value } })).status).toBe(404)
    expect((await run(PUT_GROUP, { params: { group: "status" }, body: { value: { open: "có" }, version: null } })).status).toBe(400)
    expect(change).not.toHaveBeenCalled()
  })
})

describe("/admin/site/texts", () => {
  const put = (changes: unknown) => run(PUT_TEXTS, { body: { changes } })
  const written = () => change.mock.results[0].value

  it("changes the texts named, and null removes one", async () => {
    loadCatalog.mockResolvedValue([{ key: "start", text: "Bắt đầu", place: "a" }])
    expect((await put({ start: "Vào", cart: null })).status).toBe(200)
    expect(await written()).toEqual({ start: "Vào" })
  })

  it("refuses texts the store does not have, and waits while the store is away", async () => {
    loadCatalog.mockResolvedValue([])
    expect((await put({ nope: "x" })).status).toBe(400)
    loadCatalog.mockResolvedValue(null)
    expect((await put({ start: "x" })).status).toBe(503)
    expect(change).not.toHaveBeenCalled()
    expect((await put({ cart: null })).status).toBe(200)
  })

  it("still shows what was saved while the store is away", async () => {
    loadCatalog.mockResolvedValue(null)
    listShopSettings.mockResolvedValue([{ key: "site_texts", value: { cart: "Giỏ" }, updated_at: saved }])
    const { status, body } = await run(GET_TEXTS, {})
    expect(status).toBe(200)
    expect(body).toMatchObject({ catalog: null, texts: { cart: "Giỏ" } })
    expect(body.message).toMatch(/Chữ đã lưu vẫn còn nguyên/)
  })
})
