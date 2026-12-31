import { codeCandidates, memoOf, newCode } from "../../../../src/lib/transfer/code"

const CODE = "DH7K3MX9QWAE"

describe("newCode", () => {
  it("makes codes SePay can be told to look for, all different", () => {
    const codes = Array.from({ length: 2000 }, () => newCode("DH"))
    for (const c of codes) expect(c).toMatch(/^DH[2-9A-HJKMNP-Z]{10}$/)
    expect(new Set(codes).size).toBe(codes.length)
  })
})

describe("codeCandidates", () => {
  it.each([
    CODE, CODE.toLowerCase(), `CT DEN:0912345 ${CODE} FT263650001`, `NGUYEN VAN A chuyen tien ${CODE}`,
    "MBVCB.123.DH7K 3MX9 QWAE.CT tu 0011", "dh-7k3m-x9qwae", `SEVQR ${CODE}`,
  ])("finds the code in %s", (memo) => {
    expect(codeCandidates(memo)).toContain(CODE)
  })

  it.each([null, undefined, "", "tien an trua", "DH7K3MX9", "DH0000000000"])("finds none in %s", (memo) => {
    expect(codeCandidates(memo)).not.toContain(CODE)
  })

  it("does not choke on a very long memo", () => {
    expect(codeCandidates("X".repeat(100_000)).length).toBeLessThan(10)
  })
})

it("puts the fixed words in front of the code", () => {
  expect(memoOf(CODE, " SEVQR ")).toBe(`SEVQR ${CODE}`)
  expect(memoOf(CODE, "")).toBe(CODE)
})
