import { crc32, deflateSync } from "node:zlib"

function chunk(name: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(name, "latin1"), data])
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)]
  size.writeUInt32BE(data.length)
  sum.writeUInt32BE(crc32(body))
  return Buffer.concat([size, body, sum])
}

/** A flower with `petals` petals on a transparent square, so that two requests can be told apart */
export function flowerPng(side: number, petals: number, [r, g, b]: [number, number, number]): Buffer {
  const rows = Buffer.alloc(side * (side * 4 + 1))
  const middle = side / 2
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const [dx, dy] = [x - middle, y - middle]
      const far = Math.hypot(dx, dy) / middle
      if (far > 0.95) continue
      const edge = 0.6 + 0.35 * Math.cos(petals * Math.atan2(dy, dx))
      if (far > edge) continue
      const at = y * (side * 4 + 1) + 1 + x * 4
      const colour = far < 0.2 ? [255, 201, 23] : [r, g, b]
      rows.set([...colour, 255], at)
    }
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(side, 0)
  head.writeUInt32BE(side, 4)
  head.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(rows, { level: 1 })),
    chunk("IEND", Buffer.alloc(0)),
  ])
}
