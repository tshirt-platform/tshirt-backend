import { missingPlaceholders, overrideProblem } from "../../../../src/lib/site/texts"
import { forgetCatalog, loadCatalog } from "../../../../src/lib/site/texts-catalog"
import { changesOf, firstProblem, matching, orphans, withWording } from "../../../../src/admin/lib/site-texts"

const cart = { key: "cart", text: "Giỏ hàng ({count})", place: "Đầu trang" }
const start = { key: "start", text: "Bắt đầu", place: "Trang chủ" }
const catalog = [cart, start]
const all = { search: "", place: "all", changedOnly: false }

describe("wordings of the shop's own", () => {
  it("may leave a placeholder out but not make one up", () => {
    expect(overrideProblem("Giỏ", cart.text)).toBeNull()
    expect(missingPlaceholders("Giỏ", cart.text)).toEqual(["count"])
    expect(overrideProblem("Giỏ {n}", cart.text)).toMatch(/\{n\}.*\{count\}/)
    expect(overrideProblem("  ", cart.text)).toBeTruthy()
  })
  it.each(["a\u0000b", "a\u0007b", "nửa \ud83d emoji"])("may not hold what a database cannot keep: %j", (text) => {
    expect(overrideProblem(text, cart.text)).toMatch(/ký tự lạ/)
  })
  it("may hold whole emoji, tabs and line breaks", () => expect(overrideProblem("👕\tmột\nhai", cart.text)).toBeNull())

  it("are no override when they say the default", () => {
    expect(withWording({ cart: "x" }, cart, cart.text)).toEqual({})
    expect(withWording({}, start, "Vào")).toEqual({ start: "Vào" })
  })

  it("send only what changed, and null for the default", () => {
    expect(changesOf({ cart: "a", start: "b" }, { start: "c", x: "d" })).toEqual({ cart: null, start: "c", x: "d" })
    expect(changesOf({ cart: "a" }, { cart: "a" })).toEqual({})
  })

  it("are found without accents, by place, and by having changed", () => {
    expect(matching(catalog, {}, { ...all, search: "gio hang" })).toEqual([cart])
    expect(matching(catalog, {}, { ...all, place: "Trang chủ" })).toEqual([start])
    expect(matching(catalog, { cart: "x" }, { ...all, changedOnly: true })).toEqual([cart])
    expect(firstProblem(catalog, { cart: "{n}" })?.text).toBe(cart)
    expect(orphans(catalog, { gone: "x", cart: "y" })).toEqual(["gone"])
  })
})

describe("asking the store for its texts", () => {
  const fetchMock = jest.spyOn(global, "fetch")
  const answer = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }))
  beforeEach(() => {
    forgetCatalog()
    fetchMock.mockReset()
    jest.spyOn(console, "warn").mockImplementation(() => undefined)
  })
  afterAll(() => jest.restoreAllMocks())

  it("goes on to the next address when one is down, and remembers the answer", async () => {
    fetchMock.mockRejectedValueOnce(new Error("down")).mockReturnValueOnce(answer({ texts: catalog }))
    expect(await loadCatalog(["http://a", "http://b"])).toEqual(catalog)
    expect(await loadCatalog(["http://a"])).toEqual(catalog)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("answers null for an error, and for something that is no catalogue", async () => {
    fetchMock.mockReturnValueOnce(answer({}, 500)).mockReturnValueOnce(answer({ texts: [{ key: "__proto__ x" }] }))
    expect(await loadCatalog(["http://a", "http://b"])).toBeNull()
  })
})
