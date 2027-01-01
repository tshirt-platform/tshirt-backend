import { checkedAddress } from "../../../../src/lib/emails/mail-host"
import { isUnmigrated } from "../../../../src/lib/emails/unmigrated"

const live = { NODE_ENV: "production" }
const answers = (...list: string[]) => async () => list.map((address) => ({ address, family: address.includes(":") ? 6 : 4 }))

describe("the address of the mail server", () => {
  it("is looked at again before each connection in production", async () => {
    await expect(checkedAddress("smtp.shop.vn", live, answers("8.8.8.8", "10.0.0.5"))).rejects.toMatchObject({ kind: "setup", outage: true })
    await expect(checkedAddress("smtp.shop.vn", live, answers("::ffff:127.0.0.1"))).rejects.toMatchObject({ kind: "setup" })
    await expect(checkedAddress("smtp.shop.vn", live, async () => { throw new Error("ENOTFOUND") })).rejects.toMatchObject({ kind: "setup" })
    expect(await checkedAddress("smtp.shop.vn", live, answers("2001:4860:4860::8888", "8.8.8.8"))).toBe("8.8.8.8")
  })
  it("is free elsewhere, and where the shop says so", async () => {
    expect(await checkedAddress("mailhog", { NODE_ENV: "development" }, answers("10.0.0.5"))).toBeNull()
    expect(await checkedAddress("mailhog", { ...live, SMTP_PRIVATE_HOSTS: "true" }, answers("10.0.0.5"))).toBeNull()
  })
})

describe("a database that is older than the server", () => {
  it("is told from other trouble", () => {
    expect(isUnmigrated(Object.assign(new Error("x"), { code: "42P01" }))).toBe(true)
    expect(isUnmigrated(new Error('update order_email - relation "order_email" does not exist'))).toBe(true)
    expect(isUnmigrated(new Error('column "event_at" of relation "order_email" does not exist'))).toBe(true)
    expect(isUnmigrated(new Error("Connection terminated"))).toBe(false)
    expect(isUnmigrated(null)).toBe(false)
  })
})
