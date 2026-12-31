import { randomBytes } from "node:crypto"
import { Readable } from "node:stream"
import { decryptStream, encryptStream, PrivateFileError } from "../../../../src/lib/private-files/cipher"

const meta = { filename: "đơn hàng.csv", mimeType: "text/csv" }
const PIECE = 64 * 1024

async function seal(content: Buffer, id = "a", chunk = 10_000): Promise<Buffer> {
  const stream = encryptStream(id, meta)
  const out = stream.toArray()
  for (let i = 0; i < content.length; i += chunk) stream.write(content.subarray(i, i + chunk))
  stream.end()
  return Buffer.concat(await out)
}
async function open(sealed: Buffer, id = "a", chunk = 7_777): Promise<Buffer> {
  const parts: Buffer[] = []
  for (let i = 0; i < sealed.length; i += chunk) parts.push(sealed.subarray(i, i + chunk))
  const { content } = await decryptStream(Readable.from(parts, { objectMode: false }), id)
  return Buffer.concat(await content.toArray())
}

beforeAll(() => {
  process.env.JWT_SECRET = "a-secret-for-the-private-file-tests"
})

describe("private files", () => {
  const head = Buffer.byteLength(`${JSON.stringify(meta)}\n`)
  it.each([0, 1, PIECE - head - 1, PIECE - head, PIECE - head + 1, PIECE, 3 * PIECE - head, 1_000_000])("gives back %s bytes", async (size) => {
    const content = randomBytes(size)
    expect((await open(await seal(content))).equals(content)).toBe(true)
  })

  it("keeps name and type inside, and shows nothing of either or of the content", async () => {
    const sealed = await seal(Buffer.from("khach@example.com"))
    expect(sealed.includes("khach@example.com")).toBe(false)
    expect(sealed.includes("csv")).toBe(false)
    expect((await decryptStream(Readable.from([sealed]), "a")).meta).toEqual(meta)
  })

  it("refuses a file that was changed, cut off, reordered, extended or put under another name", async () => {
    const sealed = await seal(randomBytes(3 * PIECE))
    const at = (n: number) => 20 + n * (PIECE + 16)
    const changed = Buffer.from(sealed)
    changed[at(1) + 5] ^= 1
    const swapped = Buffer.concat([sealed.subarray(0, at(1)), sealed.subarray(at(2), at(3)), sealed.subarray(at(1), at(2)), sealed.subarray(at(3))])
    for (const bad of [changed, swapped, sealed.subarray(0, at(2)), sealed.subarray(0, -1), Buffer.concat([sealed, Buffer.from("x")]), Buffer.alloc(0), Buffer.from("id,email\n1,a@b.c")]) {
      await expect(open(bad)).rejects.toBeInstanceOf(PrivateFileError)
    }
    await expect(open(sealed, "b")).rejects.toBeInstanceOf(PrivateFileError)
  })

  it("cannot be read with another server secret", async () => {
    const sealed = await seal(Buffer.from("x"))
    const before = process.env.JWT_SECRET
    process.env.JWT_SECRET = "another-secret-for-the-private-files"
    await expect(open(sealed)).rejects.toBeInstanceOf(PrivateFileError)
    process.env.JWT_SECRET = before
  })
})
