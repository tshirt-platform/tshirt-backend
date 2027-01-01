import { drawnPictures, problemOf, sharpenDrawn, sharpenSeconds, type DrawnPicture, type Place } from "../../../../src/modules/print-order/drawn-pictures"

const node = { type: "Image", drawn: true, src: "embedded:0", left: 400, top: 200, width: 100, height: 50, scaleX: 4, scaleY: 4 }
const scene = (...objects: unknown[]) =>
  Buffer.from(JSON.stringify({ objects, images: { 0: "data:image/webp;base64,QUJD", 1: "https://evil.example/x.png" } }))
const placeOf = (over: object) => drawnPictures(scene({ ...node, ...over })).pictures[0].place
/** Where a corner of the picture comes out, in scene units */
const at = ([a, b, c, d, e, f]: Place, x: number, y: number) =>
  [a * x + c * y + e, b * x + d * y + f].map((v) => Math.round(v * 800 * 100) / 100 + 0)

describe("AI pictures in a saved design", () => {
  it("lie around their middle", () => {
    const place = placeOf({})
    expect([at(place, 0, 0), at(place, 1, 1)]).toEqual([[200, 100], [600, 300]])
  })
  it("or hang from a corner", () => {
    const place = placeOf({ originX: "left", originY: "top" })
    expect([at(place, 0, 0), at(place, 1, 1)]).toEqual([[400, 200], [800, 400]])
  })
  it("turn clockwise around the point they are held by", () => {
    const place = placeOf({ angle: 90 })
    expect([at(place, 0, 0), at(place, 1, 0)]).toEqual([[500, 0], [500, 400]])
    expect(at(placeOf({ angle: 90, originX: "left", originY: "top" }), 1, 1)).toEqual([200, 600])
  })
  it("can be mirrored", () => expect(at(placeOf({ flipX: true }), 0, 0)).toEqual([600, 100]))

  it("are the only ones taken, the largest first", () => {
    const { pictures: found, skipped } = drawnPictures(scene(
      { ...node, drawn: undefined }, { ...node, visible: false }, { ...node, cropX: 5 }, { ...node, skewY: 3 }, { ...node, left: "x" },
      { ...node, src: "embedded:1" }, { ...node, src: "embedded:9" }, { ...node, src: "https://evil.example/x.png" }, null,
      { ...node, scaleX: 1 }, { ...node, scaleX: 3 },
    ))
    expect(found).toHaveLength(2)
    expect(skipped).toBe(0)
    expect(found[0].place[0]).toBeGreaterThan(found[1].place[0])
    expect(Buffer.from(found[0].bytes).toString()).toBe("ABC")
  })
  it("are unpacked once each, and only the largest few, however many there are", () => {
    const from = jest.spyOn(Buffer, "from")
    const { pictures, skipped } = drawnPictures(scene(...Array.from({ length: 5000 }, (_, i) => ({ ...node, scaleX: 1 + i / 1000 }))))
    const unpacked = from.mock.calls.filter((args) => (args as unknown[])[1] === "base64").length
    from.mockRestore()
    expect([pictures.length, skipped, unpacked]).toEqual([8, 4992, 1])
    expect(new Set(pictures.map((p) => p.bytes)).size).toBe(1)
  })
  it.each([
    ["1.7 million empty objects", "{}", 1_700_000, 0],
    ["many that say they are AI pictures", '{"drawn":true}', 350_000, 349_700],
  ])("do not hold up the server with %s", (_, object, count, skipped) => {
    const json = Buffer.from(`{"objects":[${Array(count).fill(object).join(",")}]}`)
    const from = performance.now()
    expect(drawnPictures(json)).toEqual({ pictures: [], skipped })
    expect(performance.now() - from).toBeLessThan(2500)
  })
  it("go to the renderer one at a time, each with what it made before", async () => {
    const sharpen = jest.fn(async (art: Uint8Array, _: DrawnPicture, msLeft: number) => ({ artwork: new Uint8Array([...art, msLeft > 0 ? 1 : 9]), problem: null }))
    const done = await sharpenDrawn(new Uint8Array([0]), async () => scene(node, node), sharpen, jest.fn())
    expect(done).toEqual({ artwork: new Uint8Array([0, 1, 1]), problems: [] })
    expect((await sharpenDrawn(new Uint8Array(), async () => scene(...Array(9).fill(node)), sharpen, jest.fn())).problems).toEqual(["not_sharpened"])
  })
  it("stop when the time is up, and keep what is done", async () => {
    const sharpen = jest.fn(async (art: Uint8Array, _: DrawnPicture, msLeft: number) => {
      if (art.length > 1) await new Promise((_done, failed) => setTimeout(() => failed(new Error("timeout")), msLeft))
      return { artwork: new Uint8Array([...art, 1]), problem: null }
    })
    const from = Date.now()
    const done = await sharpenDrawn(new Uint8Array([0]), async () => scene(...Array(5).fill(node)), sharpen, jest.fn(), 0.8)
    expect(done).toEqual({ artwork: new Uint8Array([0, 1]), problems: ["not_sharpened"] })
    expect(sharpen).toHaveBeenCalledTimes(2)
    expect(Date.now() - from).toBeLessThan(2000)
  })
  it("go on after one that failed", async () => {
    const sharpen = jest.fn(async (art: Uint8Array) => ({ artwork: new Uint8Array([...art, 1]), problem: null })).mockRejectedValueOnce(new Error("422"))
    const done = await sharpenDrawn(new Uint8Array([0]), async () => scene(node, node), sharpen, jest.fn())
    expect(done).toEqual({ artwork: new Uint8Array([0, 1]), problems: ["not_sharpened"] })
  })
  it("get a sensible time from the environment", () =>
    expect([undefined, "", "25", "nope", "0", "9999"].map((v) => sharpenSeconds(v))).toEqual([40, 40, 25, 40, 40, 40]))
  it("know what the renderer says", () =>
    expect(["sharp", "part", "doubt", "left", "constructor", null].map(problemOf)).toEqual([
      null, "outline_soft", "lettering_unsure", "not_sharpened", "not_sharpened", "not_sharpened",
    ]))
  it("need a scene that can be read", () => expect(() => drawnPictures(Buffer.from("nope"))).toThrow())
})
