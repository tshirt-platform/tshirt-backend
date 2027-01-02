import { fromField, toField } from "../../../../src/admin/lib/announcement"
import { groupSchema } from "../../../../src/api/admin/site/validators"
import { announcementForStore, announcementState } from "../../../../src/lib/site/announcement"
import { SITE_DEFAULTS } from "../../../../src/lib/site/defaults"

const bar = { ...SITE_DEFAULTS.announcement, on: true, text: "Giảm 10%", starts_at: "2027-01-10T00:00:00.000Z", ends_at: "2027-02-05T17:00:00.000Z" }
const at = (iso: string) => announcementState(bar, Date.parse(iso))
const problem = (value: object) => groupSchema("announcement").safeParse({ value, version: null }).error?.issues[0].message ?? null

describe("the announcement", () => {
  it("is shown from the first moment to the last, and only while it is on", () => {
    expect([at("2027-01-09T23:59:59Z"), at("2027-01-10T00:00:00Z"), at("2027-02-05T16:59:59Z"), at("2027-02-05T17:00:00Z")]).toEqual(["waiting", "shown", "shown", "over"])
    expect(announcementState({ ...bar, on: false })).toBe("off")
    expect(announcementState({ ...bar, starts_at: null, ends_at: null })).toBe("shown")
  })

  it("tells customers nothing of one that is not shown", () => {
    expect(announcementForStore(bar, Date.parse("2027-01-01T00:00:00Z"))).toBeNull()
    expect(announcementForStore(bar, Date.parse("2027-01-20T00:00:00Z"))).toEqual({ text: "Giảm 10%", link_label: "", link_href: "" })
  })

  it("refuses what could not be shown", () => {
    expect(problem(bar)).toBeNull()
    expect(problem({ ...bar, text: " " })).toContain("Hãy viết chữ")
    expect(problem({ ...bar, link_label: "Xem" })).toContain("Link cần cả")
    expect(problem({ ...bar, link_label: "Xem", link_href: "javascript:alert(1)" })).toContain("phải bắt đầu bằng")
    expect(problem({ ...bar, ends_at: bar.starts_at })).toContain("phải sau")
    expect(problem({ ...bar, ends_at: "mai" })).toContain("không hợp lệ")
  })

  it("is typed in the time of Vietnam", () => {
    expect(fromField("2027-02-05T23:59")).toBe("2027-02-05T16:59:00.000Z")
    expect(toField("2027-02-05T16:59:00.000Z")).toBe("2027-02-05T23:59")
    expect([fromField(""), fromField("2027-02-05"), fromField("2027-13-05T10:00"), toField(null)]).toEqual([null, null, null, ""])
  })
})
