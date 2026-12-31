import {
  LocalDesignStorage, placesBefore, planStorage, ShopStorage, S3DesignStorage, StorageNotConfiguredError, type StorageSetting,
} from "../../../../src/lib/design-storage"

const KEY = "designs/ece4b0c2-b387/front.png"
const ENV = { NODE_ENV: "production", S3_BUCKET_NAME: "env-bucket", S3_ENDPOINT: "https://e.example", S3_PUBLIC_URL: "https://env.example/", AWS_ACCESS_KEY_ID: "k", AWS_SECRET_ACCESS_KEY: "s" }
const setting = (over: Partial<StorageSetting> = {}): StorageSetting => ({
  saved: {
    bucket: { provider: "r2", endpoint: "https://a.example", name: "admin-bucket", region: "auto", public_url: "https://files.example" },
    checked: true,
    previous: [{ kind: "bucket", address: "https://old.example/b" }],
  },
  secrets: { access_key_id: "id", secret_access_key: "secret" },
  locked: false,
  ...over,
})

afterEach(() => jest.restoreAllMocks())

describe("planStorage", () => {
  it("prefers the admin's bucket and keeps the environment's for older files", () => {
    const plan = planStorage(setting(), ENV)
    expect(plan).toMatchObject({ source: "admin", bucket: { bucket: "admin-bucket", secretAccessKey: "secret" }, olderBucket: { bucket: "env-bucket" } })
  })

  it("falls back to the environment, then to disk outside production only", () => {
    expect(planStorage(null, ENV)).toMatchObject({ source: "environment", bucket: { bucket: "env-bucket" } })
    expect(planStorage(null, { NODE_ENV: "development" }).source).toBe("local")
    expect(planStorage(null, { NODE_ENV: "production" }).source).toBe("none")
  })

  it("still reads the saved bucket when its keys are lost", () => {
    const plan = planStorage(setting({ locked: true, secrets: {} }), ENV)
    expect(plan).toMatchObject({ source: "environment", locked: true })
    expect(plan.former).toContainEqual({ kind: "bucket", address: "https://files.example" })
  })

  it("ignores half an environment when the admin's bucket is in use", () => {
    expect(planStorage(setting(), { ...ENV, S3_PUBLIC_URL: "" }).olderBucket).toBeNull()
  })

  it("remembers every place files were stored in, once", () => {
    expect(placesBefore(setting(), ENV).map((p) => p.address)).toEqual(["https://old.example/b", "https://files.example", "https://env.example"])
    expect(placesBefore(null, { NODE_ENV: "development" })).toEqual([{ kind: "disk", address: "http://localhost:9000/static" }])
  })
})

describe("ShopStorage", () => {
  const s3 = jest.fn()
  const fetchMock = jest.fn()
  beforeEach(() => {
    s3.mockReset().mockResolvedValue(null)
    fetchMock.mockReset().mockImplementation(async () => new Response("", { status: 404 }))
    jest.spyOn(S3DesignStorage.prototype, "get").mockImplementation(s3)
    jest.spyOn(LocalDesignStorage.prototype, "get").mockResolvedValue(null)
    jest.spyOn(global, "fetch").mockImplementation(fetchMock)
  })

  it("refuses uploads in production without storage, and says what to do", async () => {
    const put = new ShopStorage(planStorage(null, { NODE_ENV: "production" })).put(KEY, Buffer.from("x"), "image/png")
    await expect(put).rejects.toBeInstanceOf(StorageNotConfiguredError)
    await expect(put).rejects.toThrow(/Lưu trữ file/)
  })

  it("reads from a bucket used before through its public address", async () => {
    fetchMock.mockResolvedValue(new Response("old"))
    const bytes = await new ShopStorage(planStorage(setting(), { NODE_ENV: "production" })).get(KEY)
    expect(bytes?.toString()).toBe("old")
    expect(fetchMock).toHaveBeenCalledWith(`https://old.example/b/${KEY}`, expect.objectContaining({ redirect: "manual" }))
  })

  it("answers null when no place has the file", async () => {
    expect(await new ShopStorage(planStorage(setting(), ENV)).get(KEY)).toBeNull()
  })

  it("reads publicly when the saved keys are wrong, and reports the refusal when that fails too", async () => {
    s3.mockRejectedValue(new Error("SignatureDoesNotMatch"))
    const storage = new ShopStorage(planStorage(setting(), { NODE_ENV: "production" }))
    fetchMock.mockImplementation(async (url) => new Response("p", { status: String(url).startsWith("https://files.example/") ? 200 : 404 }))
    expect((await storage.get(KEY))?.toString()).toBe("p")
    fetchMock.mockImplementation(async () => new Response("", { status: 404 }))
    await expect(storage.get(KEY)).rejects.toThrow("SignatureDoesNotMatch")
  })

  it("knows its own addresses and only design files behind them", () => {
    const storage = new ShopStorage(planStorage(setting(), ENV))
    for (const base of ["https://files.example", "https://env.example", "https://old.example/b", "http://localhost:9000/static"]) {
      expect(storage.keyOf(`${base}/${KEY}`)).toBe(KEY)
    }
    for (const url of [
      `https://old.example/${KEY}`, `https://files.example.evil.io/${KEY}`, `https://u:p@files.example/${KEY}`,
      "https://files.example/uploads/a.png", "https://files.example/designs/ece4b0c2-b387/%2e%2e/x.png", "nonsense",
    ]) expect(storage.keyOf(url)).toBeNull()
  })
})
