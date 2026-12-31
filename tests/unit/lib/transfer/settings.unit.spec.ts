import { bankAdvice } from "../../../../src/lib/transfer/banks"
import { DEFAULT_SETTINGS, missingForTransfers, offeredMethods, qrUrl, readSettings } from "../../../../src/lib/transfer/settings"
import { refuseSettings, settingsSchema } from "../../../../src/api/admin/transfers/validators"
import { lookBackFrom } from "../../../../src/lib/transfer/reconcile"

const full = { ...DEFAULT_SETTINGS, deposit: true, full: true, bank: "Vietcombank", account_number: "1017588888", account_holder: "NGUYEN VAN A" }

describe("what customers are offered", () => {
  it("is cash on delivery for a shop that never opened the page", () => {
    expect(offeredMethods(readSettings(undefined), false)).toEqual(["cod"])
  })
  it("leaves transfers out until everything is filled in", () => {
    expect(offeredMethods(full, true)).toEqual(["cod", "deposit", "full"])
    expect(offeredMethods(full, false)).toEqual(["cod"])
    for (const gap of [{ bank: "" }, { bank: "Momo" }, { account_number: "" }, { account_holder: "" }, { code_prefix: "" }]) {
      expect(offeredMethods({ ...full, ...gap }, true)).toEqual(["cod"])
      expect(missingForTransfers({ ...full, ...gap }, true)).toHaveLength(1)
    }
  })
})

describe("saving settings", () => {
  it("never leaves the shop without a way to pay", () => {
    expect(refuseSettings({ ...full, cod: false, deposit: false, full: false }, true)).toContain("ít nhất một")
    expect(refuseSettings({ ...full, cod: false }, false)).toContain("khoá webhook")
    expect(refuseSettings({ ...full, cod: false }, true)).toBeNull()
  })
  it("tidies what was typed and refuses what SePay would not take", () => {
    const parsed = settingsSchema.parse({ ...full, account_number: "1017 588-888", memo_words: "sevqr", code_prefix: "ao" })
    expect(parsed).toMatchObject({ account_number: "1017588888", memo_words: "SEVQR", code_prefix: "AO" })
    for (const bad of [{ percent: 0 }, { percent: 100 }, { percent: 33.3 }, { bank: "Momo" }, { code_prefix: "D1" }, { memo_words: "ÁO" }, { webhook_key: "ngan" }, { cod: "yes" }]) {
      expect(settingsSchema.safeParse({ ...full, ...bad }).success).toBe(false)
    }
  })
})

it("puts amount, memo and the virtual account in the QR code", () => {
  const url = new URL(qrUrl({ ...full, virtual_account: "VA1" }, 112000, "SEVQR DH7K3MX9QWAE"))
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ acc: "VA1", bank: "Vietcombank", amount: "112000", des: "SEVQR DH7K3MX9QWAE" })
})

it("warns about banks SePay cannot see without more", () => {
  expect(bankAdvice("OCB", "", "")).toContain("tài khoản ảo")
  expect(bankAdvice("OCB", "963NQDORDERTKP", "")).toBeNull()
  expect(bankAdvice("VietinBank", "", "")).toContain("SEVQR")
  expect(bankAdvice("VietinBank", "", "SEVQR")).toBeNull()
  expect(bankAdvice("OCB", "", "TKP001")).toBeNull()
  for (const memoCode of ["TKP001", "VA1"]) expect(bankAdvice("OCB", memoCode, "")).toContain("theo nội dung")
})

it("looks back a day past the last good run, and never more than thirty", () => {
  const now = Date.parse("2026-12-31T00:00:00Z")
  expect(lookBackFrom("2026-12-30T12:00:00Z", now).toISOString()).toBe("2026-12-29T12:00:00.000Z")
  expect(lookBackFrom("2026-01-01T00:00:00Z", now).toISOString()).toBe("2026-12-01T00:00:00.000Z")
  expect(lookBackFrom(null, now).toISOString()).toBe("2026-12-28T00:00:00.000Z")
})
