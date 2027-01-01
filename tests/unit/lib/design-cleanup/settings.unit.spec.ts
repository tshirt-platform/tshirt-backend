import { hasOwnAddress } from "../../../../src/lib/design-cleanup/settings"

describe("a server that may remove files", () => {
  const live = (address?: string) => hasOwnAddress({ NODE_ENV: "production", BACKEND_PUBLIC_URL: address })
  it("has a public address of its own in production", () => {
    expect([live(), live(" "), live("api.shop.vn"), live("http://localhost:9000"), live("http://10.0.0.4:9000"), live("http://backend:9000")]).toEqual(Array(6).fill(false))
    expect(live("https://api.shop.vn/")).toBe(true)
  })
  it("may be anything in development", () => expect(hasOwnAddress({ NODE_ENV: "development" })).toBe(true))
})
