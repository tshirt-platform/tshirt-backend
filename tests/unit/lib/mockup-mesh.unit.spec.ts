import { gridLines, moveAll, movePoint, pointAt, transform, type Mesh } from "../../../src/admin/lib/mesh"

const mesh: Mesh = [
  [[383, 704], [533, 700], [649, 684]],
  [[400, 859], [553, 851], [672, 825]],
  [[423, 1013], [578, 1001], [706, 965]],
  [[450, 1168], [605, 1152], [740, 1106]],
]

describe("mockup mesh", () => {
  it("runs through every point a person placed", () => {
    mesh.forEach((row, r) =>
      row.forEach((p, c) => {
        const [x, y] = pointAt(mesh, c / 2, r / 3)
        expect(x).toBeCloseTo(p[0], 6)
        expect(y).toBeCloseTo(p[1], 6)
      })
    )
  })

  it("draws an outline from corner to corner", () => {
    const [left] = gridLines(mesh).outline
    expect(left.startsWith("383.0,704.0 ")).toBe(true)
    expect(left.endsWith(" 450.0,1168.0")).toBe(true)
  })

  it("moves one point, or all of them, without touching the original", () => {
    expect(movePoint(mesh, 1, 2, [1, 2])[1][2]).toEqual([1, 2])
    expect(moveAll(mesh, 10, -5)[3][0]).toEqual([460, 1163])
    expect(mesh[1][2]).toEqual([672, 825])
  })

  it("scales and turns about the middle", () => {
    const middle = (m: Mesh) => [0, 1].map((a) => m.flat().reduce((s, p) => s + p[a], 0) / 12)
    const changed = transform(mesh, 0.5, 90)
    middle(changed).forEach((v, i) => expect(v).toBeCloseTo(middle(mesh)[i], 6))
    const width = (m: Mesh) => Math.hypot(m[0][2][0] - m[0][0][0], m[0][2][1] - m[0][0][1])
    expect(width(changed)).toBeCloseTo(width(mesh) / 2, 6)
  })
})
