import { addressMark } from "../../../../src/lib/ai-pictures/deps"
import { networkOf } from "../../../../src/lib/ai-pictures/network"

describe("networkOf", () => {
  it.each([
    ["1.2.3.4", "1.2.3.4"],
    ["::ffff:1.2.3.4", "1.2.3.4"],
    ["::FFFF:102:304", "1.2.3.4"],
    ["0:0:0:0:0:ffff:1.2.3.4", "1.2.3.4"],
    ["2001:ee0:4f:1::1", "2001:ee0:4f:1::/64"],
    ["2001:0EE0:004f:0001:aaaa:bbbb:cccc:dddd", "2001:ee0:4f:1::/64"],
    ["2001:ee0::5", "2001:ee0:0:0::/64"],
    ["2001:ee0:0:0:1::", "2001:ee0:0:0::/64"],
    ["fe80::1%eth0", "fe80:0:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
    ["::", "0:0:0:0::/64"],
    ["64:ff9b::1.2.3.4", "64:ff9b:0:0::/64"],
    ["unknown", "unknown"],
  ])("%s counts as %s", (address, network) => expect(networkOf(address)).toBe(network))
})

describe("addressMark", () => {
  const before = process.env.JWT_SECRET
  beforeAll(() => { process.env.JWT_SECRET = "a-secret-for-tests" })
  afterAll(() => {
    if (before === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = before
  })
  it("is the same throughout a /64 and does not show the address", () => {
    expect(addressMark("2001:ee0:4f:1::1")).toBe(addressMark("2001:ee0:4f:1:9:8:7:6"))
    expect(addressMark("2001:ee0:4f:1::1")).not.toBe(addressMark("2001:ee0:4f:2::1"))
    expect(addressMark("::ffff:1.2.3.4")).toBe(addressMark("1.2.3.4"))
    expect(addressMark("1.2.3.4")).not.toContain("1.2.3.4")
  })
})
