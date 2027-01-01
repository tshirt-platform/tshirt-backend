import { compose, sampleOrder } from "../../../../src/lib/emails/compose"
import { KIND_INFO, KINDS } from "../../../../src/lib/emails/kinds"
import type { Filled } from "../../../../src/lib/emails/markdown"
import { shortWords } from "../../../../src/lib/emails/order"
import { templateProblem } from "../../../../src/lib/emails/placeholders"
import { DEFAULT_BRAND, readBrand, writeOrderNumber } from "../../../../src/lib/shop-brand"

const STORE = "https://shop.example"
const order = (values: Filled["values"], items: Filled["items"] = []): Filled => ({ values, items })
const make = (body: string, filled: Filled, brand = DEFAULT_BRAND) => compose({ subject: "Đơn {ma_don}", body }, filled, brand, STORE)

describe("the texts that come with the platform", () => {
  it.each(KINDS)("%s uses only what it offers and leaves no brace behind", (kind) => {
    const { subject, body, placeholders } = KIND_INFO[kind]
    expect(templateProblem("subject", subject, placeholders)).toBeNull()
    expect(templateProblem("body", body, placeholders)).toBeNull()
    const mail = compose({ subject, body }, sampleOrder(STORE, kind, DEFAULT_BRAND), DEFAULT_BRAND, STORE)
    for (const part of [mail.subject, mail.html, mail.text]) expect(part).not.toMatch(/\{[a-z_]+\}|undefined|\*\*/)
  })
})

describe("what an admin writes", () => {
  it("refuses placeholders that do not exist or are not known in this email", () => {
    const allowed = KIND_INFO.paid.placeholders
    expect(templateProblem("body", "{ten khach}", allowed)).toContain("{ten khach}")
    expect(templateProblem("body", "{constructor}", allowed)).not.toBeNull()
    expect(templateProblem("body", "{dia_chi_giao}", allowed)).not.toBeNull()
    expect(templateProblem("subject", "{link_don}", allowed)).not.toBeNull()
  })
  it("knows simple markdown, and shows HTML as text", () => {
    const { html } = make("# Chào\n\n**đậm** và *nghiêng*\n- một\n- hai\n\n<script>alert(1)</script>", order({}))
    expect(html).toMatch(/<h2[^>]*>Chào<\/h2>/)
    expect(html).toContain("<strong>đậm</strong> và <em>nghiêng</em>")
    expect(html).toMatch(/<ul[^>]*><li[^>]*>một<\/li><li[^>]*>hai<\/li><\/ul>/)
    expect(html).toContain("&lt;script&gt;")
  })
  it("links only to addresses a mail program should open", () => {
    const { html } = make("[a](javascript:alert(1)) [b](data:text/html,x) [c](//evil.example) [d](/products) [e](mailto:a@b.vn)", order({}))
    expect(html).not.toMatch(/javascript:|data:text|href="\/\//)
    expect(html).toContain('href="https://shop.example/products"')
    expect(html).toContain('href="mailto:a@b.vn"')
  })
  it("makes a button of a link on its own line, and drops lines with nothing to say", () => {
    const body = "Chào\n\n{tien_khi_nhan}\n\n[Trả]({link_chuyen_khoan})\n\n[Xem]({link_don})"
    const mail = make(body, order({ link_don: `${STORE}/orders/12` }))
    expect(mail.html).toMatch(/display:inline-block[^>]*>Xem</)
    expect(mail.html).not.toContain("Trả")
    expect(mail.text.startsWith("Chào\n\nXem: https://shop.example/orders/12\n\n--")).toBe(true)
  })
})

describe("what a customer writes", () => {
  const nasty = `<img src=x onerror=alert(1)> **a** [b](https://evil.example) {tong_tien} "'&`
  it("is never HTML, markdown or a placeholder", () => {
    const { html } = make("Chào {ten_khach}\n\n{san_pham}", order({ ten_khach: nasty, tong_tien: "1 ₫" }, [{ title: nasty, detail: nasty }]))
    expect(html).not.toMatch(/<img src=x|<strong>a|href="https:\/\/evil|1 ₫/)
    expect(html.match(/&lt;img src=x/g)).toHaveLength(3)
  })
  it("cannot break out of the subject line", () => {
    const { subject } = compose({ subject: "Đơn của {ten_khach}", body: "x" }, order({ ten_khach: "A\r\nBcc: all@example.com\u2028x" }), DEFAULT_BRAND, STORE)
    expect(subject).toBe("Đơn của A Bcc: all@example.com x")
  })
  it("cannot carry an address or a whole message in a name", () => {
    expect(shortWords("  Nguyễn  Thị Mai ")).toBe("Nguyễn Thị Mai")
    expect(shortWords("Trúng thưởng, vào evil.example/x")).toBe("")
    expect(shortWords("www.evil")).toBe("")
    expect(shortWords("a".repeat(61))).toBe("")
    expect(shortWords("TP. HCM")).toBe("TP. HCM")
  })
})

describe("the shop's own looks", () => {
  it("writes an order number as the store does, unless that names no order", () => {
    const brand = readBrand(null, null, { "order.number": "DH-{number}" })
    expect(writeOrderNumber(brand, 12)).toBe("DH-12")
    expect(writeOrderNumber(readBrand(null, null, { "order.number": "Đơn của bạn" }), 12)).toBe("#12")
    expect(sampleOrder(STORE, "paid", brand).values.ma_don).toBe("DH-128")
    expect(sampleOrder(STORE, "new_order", brand).values.ma_don).toBe("#128")
  })
  it("shows the logo from the store, and the name for one mail programs cannot draw", () => {
    const logo = "/api/site-files/0b8f6a40-0000-4000-8000-000000000000.png"
    expect(make("x", order({}), readBrand({ logo_url: logo }, null)).html).toContain(`src="${STORE}${logo}"`)
    expect(make("x", order({}), readBrand({ logo_url: "/logo.svg", name: "Áo & Mực" }, null)).html).toMatch(/<span[^>]*>Áo &amp; Mực<\/span>/)
  })
  it("reads stored groups with gaps, and keeps text readable on any colour", () => {
    const brand = readBrand({ name: " ", colors: { ink: "#ffffee", accent: "red" } }, { phone: "0900", zalo: 5 })
    expect(brand).toMatchObject({ name: DEFAULT_BRAND.name, contact: { phone: "0900", zalo: "" } })
    const { html } = make("[Nút](/x)", order({}), brand)
    expect(html).toContain("color:#111111")
    expect(html).toContain("background:#111111;color:#ffffff")
    expect(html).toContain("Điện thoại 0900")
  })
})
