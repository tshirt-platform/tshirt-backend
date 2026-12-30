export type Point = [number, number]
/** 4 rows from collar to hem, each: left edge, centre line, right edge. Thousandths of the photo's width */
export type Mesh = Point[][]

const across = (t: number) => [(1 - t) * (1 - 2 * t), 4 * t * (1 - t), t * (2 * t - 1)]
const down = (t: number) => {
  const [a, b, c, d] = [t, t - 1 / 3, t - 2 / 3, t - 1]
  return [-4.5 * b * c * d, 13.5 * a * c * d, -13.5 * a * b * d, 4.5 * a * b * c]
}

/** Where the print's point (u, v), 0..1, lies. The same curve the render service prints along */
export function pointAt(mesh: Mesh, u: number, v: number): Point {
  const [cols, rows] = [across(u), down(v)]
  const at = (axis: 0 | 1) =>
    mesh.reduce((sum, row, r) => sum + rows[r] * row.reduce((s, p, c) => s + cols[c] * p[axis], 0), 0)
  return [at(0), at(1)]
}

const STEPS = 24
const line = (mesh: Mesh, at: (t: number) => [number, number]) =>
  Array.from({ length: STEPS + 1 }, (_, i) => pointAt(mesh, ...at(i / STEPS)).map((n) => n.toFixed(1)).join(",")).join(" ")

/** The grid drawn over the photo, as polyline points: 6 columns and 9 rows, the outline first */
export function gridLines(mesh: Mesh): { outline: string[]; inside: string[] } {
  const column = (u: number) => line(mesh, (t) => [u, t])
  const row = (v: number) => line(mesh, (t) => [t, v])
  return {
    outline: [column(0), column(1), row(0), row(1)],
    inside: [...[1, 2, 3, 4, 5].map((i) => column(i / 6)), ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => row(i / 9))],
  }
}

const mapPoints = (mesh: Mesh, fn: (p: Point, row: number, col: number) => Point): Mesh =>
  mesh.map((row, r) => row.map((p, c) => fn(p, r, c)))

export const movePoint = (mesh: Mesh, row: number, col: number, to: Point): Mesh =>
  mapPoints(mesh, (p, r, c) => (r === row && c === col ? to : p))

export const moveAll = (mesh: Mesh, dx: number, dy: number): Mesh => mapPoints(mesh, ([x, y]) => [x + dx, y + dy])

/** Scales and turns the whole grid about its middle */
export function transform(mesh: Mesh, scale: number, degrees = 0): Mesh {
  const all = mesh.flat()
  const [cx, cy] = [0, 1].map((axis) => all.reduce((s, p) => s + p[axis], 0) / all.length)
  const angle = (degrees * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle) * scale, Math.sin(angle) * scale]
  return mapPoints(mesh, ([x, y]) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos])
}

export const rounded = (mesh: Mesh): Mesh => mapPoints(mesh, ([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])
