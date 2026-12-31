import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { storageFormSchema } from "../../../../src/lib/storage-settings/form"
import { dropStorage, forgetPlace, saveStorage, viewStorage } from "../../../../src/lib/storage-settings/settings"

type Row = { value: Record<string, unknown>; secrets: Record<string, string>; version: number }

/** The settings table with one row, and a bucket that knows only one way of being addressed */
describe("saving a storage", () => {
  let row: Row | null = null
  let server: Server
  let base = ""
  let broken = false
  let during: (() => void) | null = null
  const files = new Map<string, Buffer>()
  const service = {
    describe: async () => row && { value: row.value, secrets: {}, locked: false, updated_at: `t${row.version}` },
    read: async () => row && { value: row.value, secrets: row.secrets },
    save: async (_key: string, value: unknown, secrets: Record<string, string | null | undefined> = {}) => {
      const kept = { ...row?.secrets }
      for (const [name, secret] of Object.entries(secrets)) {
        if (secret === null) delete kept[name]
        else if (secret) kept[name] = secret
      }
      row = { value: value as Row["value"], secrets: kept, version: (row?.version ?? 0) + 1 }
    },
  } as unknown as Parameters<typeof saveStorage>[0]
  const form = (over: Record<string, unknown> = {}) =>
    storageFormSchema.parse({ provider: "s3", endpoint: base, bucket: "shop", region: "auto", public_url: `${base}/shop`, access_key_id: "k", secret_access_key: "s", ...over })

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      const url = (req.url ?? "").split("?")[0]
      const body = Buffer.concat(await req.toArray())
      during?.()
      if (broken || !url.startsWith("/shop")) return res.writeHead(403).end("<Error><Code>AccessDenied</Code></Error>")
      if (req.url?.includes("list-type=2")) return res.writeHead(200).end("<ListBucketResult></ListBucketResult>")
      if (req.method === "PUT") files.set(url, body)
      const found = files.get(url)
      res.writeHead(found ? 200 : 404).end(req.method === "GET" ? found : undefined)
    })
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => {
    server.closeAllConnections()
    server.close()
  })
  beforeEach(() => {
    row = null
    broken = false
    during = null
  })
  const previous = () => (row?.value.previous as { address: string }[]).map((p) => p.address)

  it("keeps the addressing that worked", async () => {
    expect((await saveStorage(service, form())).kind).toBe("saved")
    expect(row?.value).toMatchObject({ checked: true, bucket: { path_style: true } })
  })

  it("does not write over what somebody else saved during the test", async () => {
    await saveStorage(service, form())
    during = () => {
      during = null
      if (row) row = { ...row, version: 50 }
    }
    expect(await saveStorage(service, form({ public_url: `${base}/shop/` }))).toEqual({ kind: "stale" })
    expect(row?.version).toBe(50)
  })

  it("lets only one of two saves at the same moment through", async () => {
    const kinds = (await Promise.all([saveStorage(service, form()), saveStorage(service, form())])).map((o) => o.kind)
    expect(kinds.sort()).toEqual(["saved", "stale"])
  })

  it("forgets a bucket that never worked, but not one that works by now", async () => {
    broken = true
    expect((await saveStorage(service, form())).kind).toBe("failed")
    expect((await saveStorage(service, form({ force: true }))).kind).toBe("saved")
    expect(await dropStorage(service)).toBe("done")
    expect(previous()).not.toContain(`${base}/shop`)

    await saveStorage(service, form({ force: true }))
    broken = false
    await dropStorage(service)
    expect(previous()).toContain(`${base}/shop`)
    expect(row?.secrets).toEqual({})
  })

  it("lets the shop drop a former bucket, but not the server's disk", async () => {
    await saveStorage(service, form())
    await dropStorage(service)
    const env = { NODE_ENV: "production" }
    const former = (await viewStorage(service, env)).former
    expect(former).toContainEqual({ kind: "bucket", address: `${base}/shop`, removable: true })
    expect(former.filter((p) => p.kind === "disk").every((p) => !p.removable)).toBe(true)
    await forgetPlace(service, `${base}/shop`)
    expect((await viewStorage(service, env)).former.map((p) => p.address)).not.toContain(`${base}/shop`)
  })
})
