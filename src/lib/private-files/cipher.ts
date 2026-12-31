import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"
import { Readable, Transform, type TransformCallback } from "node:stream"
import { deriveKey } from "../../modules/shop-settings/crypto"

/**
 * AES-256-GCM in pieces, so an export of any size is written and read without being held in memory.
 * Layout: "TPF1", 16 bytes of salt, then pieces of 64 KB each followed by its tag. A piece's nonce is its number
 * plus a mark on the last one, so pieces that were swapped, repeated or cut off are refused.
 */
const MAGIC = Buffer.from("TPF1")
const SALT_BYTES = 16
const TAG_BYTES = 16
const PIECE = 64 * 1024
const INFO = "tshirt-platform/private-files"

export interface PrivateMeta {
  filename: string
  mimeType: string
}

export class PrivateFileError extends Error {}

function nonce(index: number, last: boolean): Buffer {
  const bytes = Buffer.alloc(12)
  bytes.writeUInt32BE(index, 7)
  bytes[11] = last ? 1 : 0
  return bytes
}

/** What is written to it comes out encrypted. `id` is the file's own name, so its content cannot be put under another */
export function encryptStream(id: string, meta: PrivateMeta): Transform {
  const salt = randomBytes(SALT_BYTES)
  const key = deriveKey(INFO, process.env, salt)
  let index = 0
  let waiting: Buffer[] = [Buffer.from(`${JSON.stringify(meta)}\n`)]
  let size = waiting[0].length

  const seal = (piece: Buffer, last: boolean) => {
    const cipher = createCipheriv("aes-256-gcm", key, nonce(index++, last)).setAAD(Buffer.from(id))
    return Buffer.concat([cipher.update(piece), cipher.final(), cipher.getAuthTag()])
  }
  const stream = new Transform({
    transform(chunk: Buffer, _encoding, done: TransformCallback) {
      waiting.push(chunk)
      size += chunk.length
      if (size > PIECE) {
        let rest = Buffer.concat(waiting)
        // Always keeps something back, since only the end knows which piece is the last
        for (; rest.length > PIECE; rest = rest.subarray(PIECE)) this.push(seal(rest.subarray(0, PIECE), false))
        waiting = [rest]
        size = rest.length
      }
      done()
    },
    flush(done: TransformCallback) {
      this.push(seal(Buffer.concat(waiting), true))
      done()
    },
  })
  stream.push(Buffer.concat([MAGIC, salt]))
  return stream
}

async function* pieces(source: Readable, id: string): AsyncGenerator<Buffer> {
  const head = MAGIC.length + SALT_BYTES
  let key: Buffer | null = null
  let index = 0
  let waiting: Buffer[] = []
  let size = 0

  const open = (sealed: Buffer, last: boolean): Buffer => {
    if (!key || sealed.length < TAG_BYTES) throw new PrivateFileError("The file is cut off")
    const split = sealed.length - TAG_BYTES
    try {
      const decipher = createDecipheriv("aes-256-gcm", key, nonce(index++, last), { authTagLength: TAG_BYTES })
        .setAAD(Buffer.from(id))
        .setAuthTag(sealed.subarray(split))
      return Buffer.concat([decipher.update(sealed.subarray(0, split)), decipher.final()])
    } catch {
      throw new PrivateFileError("The file was changed, or the server's secret has")
    }
  }

  for await (const chunk of source as AsyncIterable<Buffer>) {
    waiting.push(chunk)
    size += chunk.length
    if (size <= PIECE + TAG_BYTES + (key ? 0 : head)) continue
    let rest = Buffer.concat(waiting)
    if (!key) {
      key = readHead(rest)
      rest = rest.subarray(head)
    }
    for (; rest.length > PIECE + TAG_BYTES; rest = rest.subarray(PIECE + TAG_BYTES)) {
      yield open(rest.subarray(0, PIECE + TAG_BYTES), false)
    }
    waiting = [rest]
    size = rest.length
  }
  let rest = Buffer.concat(waiting)
  if (!key) {
    key = readHead(rest)
    rest = rest.subarray(head)
  }
  yield open(rest, true)
}

function readHead(start: Buffer): Buffer {
  if (!start.subarray(0, MAGIC.length).equals(MAGIC)) throw new PrivateFileError("Not a private file of this shop")
  return deriveKey(INFO, process.env, start.subarray(MAGIC.length, MAGIC.length + SALT_BYTES))
}

/** Nothing is handed out before it was checked. Fails before the first byte for a wrong file or secret */
export async function decryptStream(source: Readable, id: string): Promise<{ meta: PrivateMeta; content: Readable }> {
  const plain = pieces(source, id)
  const first = await plain.next()
  const bytes: Buffer = first.done ? Buffer.alloc(0) : first.value
  const end = bytes.indexOf("\n")
  if (end < 0) throw new PrivateFileError("The file has no name")
  const meta = JSON.parse(bytes.subarray(0, end).toString("utf8")) as PrivateMeta

  async function* content(): AsyncGenerator<Buffer> {
    try {
      if (end + 1 < bytes.length) yield bytes.subarray(end + 1)
      yield* plain
    } finally {
      source.destroy()
    }
  }
  return { meta, content: Readable.from(content(), { objectMode: false }) }
}
