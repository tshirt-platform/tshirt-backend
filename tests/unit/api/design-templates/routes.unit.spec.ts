import { Readable } from "node:stream"

const storage = { put: jest.fn(), get: jest.fn() }
jest.mock("../../../../src/lib/design-storage", () => ({
  getDesignStorage: async () => storage,
  readDesignFile: async (key: string) => storage.get(key),
}))

import { GET as adminList, POST as create } from "../../../../src/api/admin/design-templates/route"
import { DELETE, POST as change } from "../../../../src/api/admin/design-templates/[id]/route"
import { POST as upload } from "../../../../src/api/admin/design-templates/files/route"
import { GET as storeList } from "../../../../src/api/store/design-templates/route"
import { GET as storeFile } from "../../../../src/api/store/design-templates/[id]/[file]/route"
import { png } from "../../lib/design-templates/pictures"
import { row } from "../../lib/design-templates/row"

const KEY = "design-templates/0f8fad5b-d9cb-469f-a165-70867728950e.png"
const line = { text: "12A", font: "Áp phích", color: "ink", width: 400, y: 300 }
const about = { name: "Lớp 12A", cloth: "Đen", is_visible: true, product_types: [], product_ids: [] }

const templates = { listInOrder: jest.fn(), find: jest.fn(), addAfter: jest.fn(), updateDesignTemplates: jest.fn(), softDeleteDesignTemplates: jest.fn() }
const products = { listProducts: jest.fn() }
type Handler = (req: never, res: never) => Promise<void>

async function call(handler: Handler, req: Record<string, unknown> = {}, body?: Buffer) {
  const res = { code: 200, sent: undefined as unknown, headers: {} as Record<string, string>, setHeader(k: string, v: string) { res.headers[k] = v }, status(c: number) { res.code = c; return res }, json(b: unknown) { res.sent = b }, send(b: unknown) { res.sent = b } }
  const scope = { resolve: (name: string) => (name === "designTemplate" ? templates : products) }
  await handler(Object.assign(Readable.from(body ? [body] : []), { scope, params: {}, query: {}, headers: {}, ...req }) as never, res as never)
  return res
}

beforeEach(() => {
  for (const mock of [...Object.values(templates), ...Object.values(products), ...Object.values(storage)]) mock.mockReset()
  templates.listInOrder.mockResolvedValue([])
  templates.addAfter.mockImplementation(async (data) => row({ ...data, id: "new" }))
  templates.updateDesignTemplates.mockImplementation(async (data) => row(data))
  jest.spyOn(console, "error").mockImplementation(() => undefined)
})
afterEach(() => jest.restoreAllMocks())

describe("saving a template", () => {
  it("stores lettering after the one it was copied from", async () => {
    templates.find.mockResolvedValue(row({ id: "team" }))
    const res = await call(create, { body: { ...about, kind: "text", lines: [line], copy_of: "team" } })
    expect(res.code).toBe(201)
    expect(templates.addAfter).toHaveBeenCalledWith(expect.objectContaining({ name: "Lớp 12A", lines: [line], picture_key: null, thumb_key: null }), "team")
  })

  it("measures a picture itself, and lends the picture of the one copied", async () => {
    storage.get.mockResolvedValue(png(1200, 900))
    await call(create, { body: { ...about, kind: "picture", picture_key: KEY } })
    expect(templates.addAfter.mock.calls[0][0]).toMatchObject({ picture_key: KEY, picture_width: 1200, picture_height: 900 })
    templates.find.mockResolvedValue(row({ kind: "picture", lines: null, picture_key: "starter/t4.webp", picture_width: 10, picture_height: 20, thumb_key: "starter/t4-thumb.webp" }))
    await call(create, { body: { ...about, kind: "picture", copy_of: "t4" } })
    expect(templates.addAfter.mock.calls[1][0]).toMatchObject({ picture_key: "starter/t4.webp", thumb_key: "starter/t4-thumb.webp" })
  })

  it.each([
    ["lettering without lines", { kind: "text" }],
    ["a picture without one", { kind: "picture" }],
    ["a picture that was never uploaded", { kind: "picture", picture_key: KEY }],
    ["a customer's design as the picture", { kind: "picture", picture_key: "designs/abc/front.png" }],
    ["lines on a picture", { kind: "picture", picture_key: KEY, lines: [line] }],
    ["an unknown field", { kind: "text", lines: [line], rank: 1 }],
    ["an unknown product type", { kind: "text", lines: [line], product_types: ["mug"] }],
  ])("refuses %s", async (_name, more) => {
    const res = await call(create, { body: { ...about, ...more } })
    expect(res.code).toBe(400)
    expect(templates.addAfter).not.toHaveBeenCalled()
  })

  it("changes only what is named, and drops a small picture that no longer matches", async () => {
    templates.find.mockResolvedValue(row())
    await call(change, { params: { id: "dtpl_1" }, body: { is_visible: false } })
    expect(templates.updateDesignTemplates).toHaveBeenLastCalledWith({ id: "dtpl_1", is_visible: false })
    await call(change, { params: { id: "dtpl_1" }, body: { lines: [line] } })
    expect(templates.updateDesignTemplates).toHaveBeenLastCalledWith({ id: "dtpl_1", lines: [line], thumb_key: null })
    await call(change, { params: { id: "dtpl_1" }, body: { name: "Khác", cloth: "Đỏ" } })
    expect(templates.updateDesignTemplates).toHaveBeenLastCalledWith({ id: "dtpl_1", name: "Khác", cloth: "Đỏ" })
    await call(change, { params: { id: "dtpl_1" }, body: { cloth: "Đen" } })
    expect(templates.updateDesignTemplates).toHaveBeenLastCalledWith({ id: "dtpl_1", cloth: "Đen", thumb_key: null })
  })

  it("says so when the template is gone", async () => {
    templates.find.mockResolvedValue(null)
    expect((await call(change, { params: { id: "x" }, body: {} })).code).toBe(404)
    expect((await call(DELETE, { params: { id: "x" } })).code).toBe(404)
  })

  it("lists all of them with the store's address", async () => {
    templates.listInOrder.mockResolvedValue([row({ is_visible: false })])
    expect((await call(adminList)).sent).toMatchObject({ design_templates: [{ id: "dtpl_1", is_visible: false }], store_origins: expect.any(Array) })
  })
})

describe("uploading", () => {
  it("names the file itself, by what its bytes are", async () => {
    const res = await call(upload, { query: { use: "picture" }, headers: { "content-type": "text/html" } }, png(900, 900))
    expect(res).toMatchObject({ code: 201, sent: { key: expect.stringMatching(/^design-templates\/[0-9a-f-]{36}\.png$/), width: 900 } })
    expect(storage.put.mock.calls[0][2]).toBe("image/png")
  })

  it("refuses other files, large ones and an unknown purpose", async () => {
    expect((await call(upload, { query: { use: "picture" } }, Buffer.from("<svg/>"))).code).toBe(400)
    expect((await call(upload, { query: { use: "thumb" } }, Buffer.alloc(1024 * 1024 + 1))).code).toBe(413)
    expect((await call(upload, { query: { use: "logo" } }, png(900, 900))).code).toBe(400)
    expect(storage.put).not.toHaveBeenCalled()
  })

  it("explains when the place for files is away", async () => {
    storage.put.mockRejectedValue(new Error("down"))
    expect(await call(upload, { query: { use: "picture" } }, png(900, 900))).toMatchObject({ code: 502, sent: { message: expect.stringMatching(/Chưa lưu được/) } })
  })
})

describe("what customers get", () => {
  it("asks for shown templates only and filters them by product", async () => {
    templates.listInOrder.mockResolvedValue([row(), row({ id: "bags", product_types: ["tote"] }), row({ id: "one", product_ids: ["prod_1"] })])
    products.listProducts.mockResolvedValue([{ id: "prod_1", handle: "ao-thun", metadata: null }])
    const res = await call(storeList, { query: { product_id: "prod_1" } })
    expect(templates.listInOrder).toHaveBeenCalledWith({ is_visible: true })
    expect((res.sent as { design_templates: { id: string }[] }).design_templates.map((t) => t.id)).toEqual(["dtpl_1", "one"])
    expect(res.headers["Cache-Control"]).toBe("public, max-age=20")
    expect((await call(storeList, { query: { product_id: "a b" } })).code).toBe(400)
  })

  it("serves pictures of shown templates, for ever under their version", async () => {
    storage.get.mockResolvedValue(png(900, 900))
    const shown = row({ kind: "picture", picture_key: KEY, thumb_key: null })
    templates.find.mockResolvedValue(shown)
    const ask = (file: string, v: string) => call(storeFile, { params: { id: "a", file }, query: { v } })
    expect((await ask("picture", "0f8fad5b")).headers["Cache-Control"]).toMatch(/^public.*immutable/)
    expect((await ask("picture", "old")).headers["Cache-Control"]).toBe("no-store")
    expect((await ask("thumb", "0f8fad5b")).code).toBe(200) // no small one: the picture stands in
    expect((await ask("lines", "x")).code).toBe(404)
    templates.find.mockResolvedValue({ ...shown, is_visible: false })
    expect((await ask("picture", "0f8fad5b")).code).toBe(404)
  })
})
