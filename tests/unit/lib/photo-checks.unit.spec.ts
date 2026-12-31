import { closeUp } from "../../../src/admin/components/mockups/fit"
import { checkLines } from "../../../src/admin/lib/photo-checks"

describe("photo checks", () => {
  it("puts the worst first and says what to do about it", () => {
    const lines = checkLines([
      { code: "folds", level: "good", value: 4 },
      { code: "turned", level: "weak", value: 2 },
      { code: "pixels", level: "bad", value: 300 },
      { code: "from-a-later-version", level: "bad", value: 1 },
    ])
    expect(lines.map((l) => l.code)).toEqual(["pixels", "turned", "folds"])
    expect(lines[0].advice).toContain("Cắt ảnh gốc sát người hơn")
  })
})

describe("closeUp", () => {
  it("fills the frame with the chest and never leaves the photo", () => {
    const row = (y: number): [number, number][] => [[300, y], [500, y], [700, y]]
    const { photo } = closeUp({ mesh: [row(300), row(500), row(700), row(900)], width: 1000, height: 1500 })
    const share = 100 / parseFloat(photo.width)
    expect(share).toBeCloseTo(0.448)
    // The frame's middle is the centre line of the shirt
    expect((-parseFloat(photo.left) / 100) * share + share / 2).toBeCloseTo(0.5)
    expect(parseFloat(photo.top)).toBeLessThanOrEqual(0)
    const edge = closeUp({ mesh: [row(0), row(200), row(400), row(600)], width: 1000, height: 1500 })
    expect(parseFloat(edge.photo.top)).toBeCloseTo(0)
  })
})
