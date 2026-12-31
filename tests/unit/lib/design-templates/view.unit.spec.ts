import { isUploadKey, versionOf } from "../../../../src/lib/design-templates/files"
import { storeOrigins } from "../../../../src/lib/design-templates/store-origins"
import { forStore, isOffered, kindOf } from "../../../../src/lib/design-templates/view"
import { row } from "./row"

describe("which products a template is offered for", () => {
  const tote = { id: "prod_tote", type: "tote" as const }
  const all = { product_types: [], product_ids: [] }

  it("is every product, a kind of product, or a chosen one", () => {
    expect(isOffered(all, tote)).toBe(true)
    expect(isOffered({ ...all, product_types: ["tote"] }, tote)).toBe(true)
    expect(isOffered({ ...all, product_ids: ["prod_tote"] }, tote)).toBe(true)
    expect(isOffered({ product_types: ["polo"], product_ids: ["prod_tote"] }, tote)).toBe(true)
    expect(isOffered({ product_types: ["polo"], product_ids: ["prod_other"] }, tote)).toBe(false)
  })

  it("leaves an unknown product with what is offered for all", () => {
    expect(isOffered(all, null)).toBe(true)
    expect(isOffered({ ...all, product_types: ["tote"] }, null)).toBe(false)
  })

  it("takes the kind from the address of a product without settings", () => {
    expect(kindOf({ id: "p", handle: "ao-hoodie", metadata: null }).type).toBe("hoodie")
  })
})

describe("what the store is told", () => {
  it("is enough to draw it, without a word about where files are kept", () => {
    const told = forStore(row({ kind: "picture", lines: null, picture_key: "design-templates/0f8fad5b-d9cb-469f-a165-70867728950e.png", thumb_key: "design-templates/7c9e6679-7425-40de-944b-e07fc1f90ae7.webp" }))
    expect(told.picture?.version).toBe("0f8fad5b")
    expect(told.thumb_version).toBe("7c9e6679")
    expect(JSON.stringify(told)).not.toMatch(/design-templates\/|product_|is_visible/)
  })
})

describe("file keys", () => {
  it("are only our own uploads, never a customer's design", () => {
    expect(isUploadKey("design-templates/0f8fad5b-d9cb-469f-a165-70867728950e.png")).toBe(true)
    for (const key of ["designs/abc/front.png", "design-templates/../designs/a.png", "starter/t1.webp", "design-templates/0f8fad5b-d9cb-469f-a165-70867728950e.svg"]) {
      expect(isUploadKey(key)).toBe(false)
    }
    expect(versionOf("starter/t4.webp")).toBe("t4")
  })
})

describe("storeOrigins", () => {
  it("reads STORE_CORS, without patterns, repeats and Medusa's example", () => {
    expect(storeOrigins("http://localhost:3000/, https://shop.vn,https://shop.vn, /\\.shop\\.vn$/, https://docs.medusajs.com,javascript:x")).toEqual(["http://localhost:3000", "https://shop.vn"])
    expect(storeOrigins("")).toEqual([])
  })
})
