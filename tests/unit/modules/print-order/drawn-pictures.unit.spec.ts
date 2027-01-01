import { drawnPictures, type Place } from "../../../../src/modules/print-order/drawn-pictures"

const node = { type: "Image", drawn: true, src: "embedded:0", left: 400, top: 200, width: 100, height: 50, scaleX: 4, scaleY: 4 }
const scene = (...objects: unknown[]) =>
  Buffer.from(JSON.stringify({ objects, images: { 0: "data:image/webp;base64,QUJD", 1: "https://evil.example/x.png" } }))
const placeOf = (over: object) => drawnPictures(scene({ ...node, ...over }))[0].place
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
    const found = drawnPictures(scene(
      { ...node, drawn: undefined }, { ...node, visible: false }, { ...node, cropX: 5 }, { ...node, skewY: 3 }, { ...node, left: "x" },
      { ...node, src: "embedded:1" }, { ...node, src: "embedded:9" }, { ...node, src: "https://evil.example/x.png" }, null,
      { ...node, scaleX: 1 }, { ...node, scaleX: 3 },
    ))
    expect(found).toHaveLength(2)
    expect(found[0].place[0]).toBeGreaterThan(found[1].place[0])
    expect(Buffer.from(found[0].bytes).toString()).toBe("ABC")
  })
  it("need a scene that can be read", () => expect(() => drawnPictures(Buffer.from("nope"))).toThrow())
})
