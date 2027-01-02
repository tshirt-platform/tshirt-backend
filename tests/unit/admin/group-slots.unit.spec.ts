import { DEFAULT_PRINT_CONFIG_META, parsePrintConfig } from "@tshirt-platform/shared"
import { slotErrors, suggestedSlot, withSlot } from "../../../src/admin/lib/group-slots"
import { formError, switchType } from "../../../src/admin/lib/print-form"

const config = DEFAULT_PRINT_CONFIG_META
const usual = suggestedSlot(config, "front")!

describe("where the pictures of a group go", () => {
  it("accepts the suggested place, and keeps it when saved", () => {
    const own = withSlot(config, "front", usual)
    expect(slotErrors(own, "front")).toEqual({})
    expect(formError(own)).toBeNull()
    expect(parsePrintConfig(own)?.group_slots).toEqual({ front: usual })
  })

  it("says which number has to change", () => {
    const wrong = (change: object) => slotErrors(withSlot(config, "front", { ...usual, ...change }), "front")
    expect(wrong({ width_mm: 100 })).toEqual({ width: "Rộng ít nhất 15 cm." })
    expect(wrong({ width_mm: 900 }).width).toMatch(/^Khung in chỉ cho rộng/)
    expect(wrong({ height_mm: 1500 }).height).toMatch(/^Khung in chỉ cho cao/)
    expect(wrong({ top_mm: 1800 }).top).toBeDefined()
    expect(formError(withSlot(config, "front", { ...usual, width_mm: 900 }))).toMatch(/áo nhóm/)
  })

  it("goes back to the automatic place without leaving anything behind", () => {
    expect(withSlot(withSlot(config, "front", usual), "front", null)).not.toHaveProperty("group_slots")
  })

  it("does not take the place on a shirt along to a bag", () => {
    expect(switchType(withSlot(config, "front", usual), "tote", [], null)).not.toHaveProperty("group_slots")
  })
})
