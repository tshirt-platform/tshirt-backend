import { isEmail, orderLink, storeFromCors } from "../../../../src/lib/emails/addresses"
import { cleanPassword, sameAccount, settingsSchema, smtpProblem } from "../../../../src/lib/emails/form"
import { readSettings, type Smtp } from "../../../../src/lib/emails/settings"

const gmail: Smtp = { preset: "gmail", host: "smtp.gmail.com", port: 465, security: "tls", user: "shop@gmail.com" }
const form = (over: object = {}) => ({ ...readSettings(null), smtp: gmail, from_address: "shop@gmail.com", ...over })
const problemOf = (over: object) => {
  const r = settingsSchema.safeParse(form(over))
  return r.success ? null : r.error.issues[0].message
}

describe("the settings form", () => {
  it("takes the defaults, and a store address without its slash", () => {
    expect(problemOf({})).toBeNull()
    expect(settingsSchema.parse(form({ store_url: "https://tenshop.vn/" })).store_url).toBe("https://tenshop.vn")
  })
  it.each([
    [{ from_address: "a@b.vn, c@d.vn" }, "Địa chỉ gửi"],
    [{ from_name: "A\r\nBcc: x@y.vn" }, "Tên người gửi"],
    [{ store_url: "javascript:alert(1)" }, "Địa chỉ trang bán hàng"],
    [{ store_url: "https://a:b@shop.vn" }, "Địa chỉ trang bán hàng"],
    [{ smtp: { ...gmail, host: "http://x" } }, "Máy chủ SMTP"],
    [{ reminder_hours: 0 }, "Nhắc sau"],
    [{ kinds: { ...readSettings(null).kinds, paid: { on: true, subject: null, body: "{mat_khau}" } } }, "{mat_khau}"],
  ])("refuses %j", (over, word) => expect(problemOf(over)).toContain(word))
  it("knows one address from two", () => {
    expect(["a@b.vn", "chị@shop.vn", "a+b@mail.shop.vn"].every(isEmail)).toBe(true)
    expect(["", "a@b", "a@b.vn,c@d.vn", "A <a@b.vn>", "a@b.vn\n", "a b@c.vn"].some(isEmail)).toBe(false)
  })
})

describe("where the server may connect to", () => {
  const live = { NODE_ENV: "production" }
  const other: Smtp = { ...gmail, preset: "other" }
  it("keeps a real shop to mail servers outside its own network", async () => {
    expect(await smtpProblem({ ...other, host: "127.0.0.1" }, live)).not.toBeNull()
    expect(await smtpProblem({ ...other, host: "169.254.169.254", port: 25, security: "none", user: "" }, live)).not.toBeNull()
    expect(await smtpProblem({ ...other, port: 6379 }, live)).not.toBeNull()
    expect(await smtpProblem({ ...other, security: "none" }, live)).not.toBeNull()
    expect(await smtpProblem({ ...other, host: "127.0.0.1" }, { ...live, SMTP_PRIVATE_HOSTS: "true" })).toBeNull()
    expect(await smtpProblem({ ...other, host: "127.0.0.1", port: 2500 }, { NODE_ENV: "development" })).toBeNull()
  })
  it("uses a stored password for its own account only", () => {
    expect(sameAccount(gmail, { ...gmail, port: 587 })).toBe(true)
    expect(sameAccount(gmail, { ...gmail, host: "smtp.evil.example" })).toBe(false)
    expect(cleanPassword(gmail, "abcd efgh ijkl mnop")).toBe("abcdefghijklmnop")
    expect(cleanPassword({ ...gmail, preset: "other" }, "a b")).toBe("a b")
  })
})

describe("the store's address", () => {
  it("prefers the public one", () => {
    expect(storeFromCors("http://localhost:3000,https://shop.vn")).toBe("https://shop.vn")
    expect(storeFromCors("http://localhost:3000")).toBe("http://localhost:3000")
    expect(storeFromCors("")).toBeNull()
  })
  it("gives an order link that holds nothing but the number", () => {
    expect(orderLink("https://shop.vn", 12)).toBe("https://shop.vn/orders/12")
  })
})
