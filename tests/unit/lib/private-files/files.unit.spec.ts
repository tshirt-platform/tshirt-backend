import { mkdtemp, readdir, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { LocalDesignStorage } from "../../../../src/lib/design-storage/local"

let stores: unknown[] = []
jest.mock("../../../../src/lib/design-storage/current", () => ({ getDesignStorage: async () => ({ stores }) }))

import { isExpired, isPrivateKey, LIFETIME_MS, newPrivateName, privateFileUrl, sweepPrivateFiles } from "../../../../src/lib/private-files/files"

const NOW = 1_800_000_000_000

describe("names of private files", () => {
  it("cannot be guessed, and survive what Medusa's providers add to them", () => {
    const { id, filename } = newPrivateName(NOW)
    expect(newPrivateName(NOW).id).not.toBe(id)
    const local = filename.replace("private/", `private/${NOW + 3}-`)
    const s3 = filename.replace(".bin", "-01ARZ3NDEKTSV4RRFFQ69G5FAV.bin")
    for (const key of [filename, local, s3]) {
      expect(isPrivateKey(key)).toBe(true)
      expect(isExpired(key, NOW + LIFETIME_MS)).toBe(false)
      expect(isExpired(key, NOW + LIFETIME_MS + 1)).toBe(true)
    }
    expect(privateFileUrl(filename)).toBe(`/admin/private-files/${NOW}-${id}.bin`)
  })

  it.each(["uploads/a.png", "private/../designs/x.png", "private/a.bin", `private/${NOW}-${"a".repeat(32)}.bin/..`])("%s is none", (key) => {
    expect(isPrivateKey(key)).toBe(false)
    expect(isExpired(key)).toBe(false)
  })
})

describe("sweepPrivateFiles", () => {
  it("removes only private files older than a day, and goes on when one place fails", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "private-"))
    const disk = new LocalDesignStorage(root, "http://x/static")
    const [old, fresh] = [newPrivateName(NOW - LIFETIME_MS - 1).filename, newPrivateName(NOW - 1000).filename]
    for (const key of [old, fresh, "private/note.txt", "uploads/photo.png"]) await disk.put(key, Buffer.from("x"))
    stores = [{ address: "https://closed.example", list: async () => { throw new Error("AccessDenied") } }, disk]
    const warn = jest.fn()

    expect(await sweepPrivateFiles(warn, NOW)).toBe(1)
    expect((await readdir(path.join(root, "private"))).map((f) => `private/${f}`).sort()).toEqual([fresh, "private/note.txt"].sort())
    expect(await disk.has("uploads/photo.png")).toBe(true)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("closed.example"))
    await rm(root, { recursive: true, force: true })
  })
})
