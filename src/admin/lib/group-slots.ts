import { groupSlot, MIN_SLOT_MM, suggestGroupSlot, toGarmentMeasurements, type DesignSide, type GroupSlot, type PrintConfigMeta } from "@tshirt-platform/shared"
import { cm } from "./print-text"

/** What the print frame of a side leaves for a group: nothing when it is too small or beside the middle */
export const suggestedSlot = (c: PrintConfigMeta, side: DesignSide): GroupSlot | null => suggestGroupSlot(toGarmentMeasurements(c), side)

export type SlotErrors = Partial<Record<"width" | "height" | "top", string>>

/** What is wrong with the slot a shop typed: it has to lie inside the print frame and leave room for a picture */
export function slotErrors(c: PrintConfigMeta, side: DesignSide): SlotErrors {
  const own = c.group_slots?.[side]
  if (!own) return {}
  const errors: SlotErrors = {}
  if (own.width_mm < MIN_SLOT_MM.width) errors.width = `Rộng ít nhất ${cm(MIN_SLOT_MM.width)} cm.`
  if (own.height_mm < MIN_SLOT_MM.height) errors.height = `Cao ít nhất ${cm(MIN_SLOT_MM.height)} cm.`
  if (own.top_mm < 0) errors.top = "Không được nhỏ hơn 0."
  if (Object.keys(errors).length > 0) return errors
  const fits = groupSlot(toGarmentMeasurements(c), side, c.group_slots)
  if (!fits) return { top: "Chỗ này nằm ngoài khung in." }
  if (fits.top_mm > own.top_mm + 0.1) return { top: `Khung in bắt đầu cách cổ ${cm(fits.top_mm)} cm.` }
  if (fits.width_mm < own.width_mm - 0.1) return { width: `Khung in chỉ cho rộng ${cm(fits.width_mm)} cm.` }
  if (fits.height_mm < own.height_mm - 0.1) return { height: `Khung in chỉ cho cao ${cm(fits.height_mm)} cm.` }
  return {}
}

/** Sets the slot of a side, or hands it back to the automatic one */
export function withSlot(c: PrintConfigMeta, side: DesignSide, slot: GroupSlot | null): PrintConfigMeta {
  const { [side]: _old, ...others } = c.group_slots ?? {}
  const group_slots = slot ? { ...others, [side]: slot } : others
  const { group_slots: _all, ...rest } = c
  return Object.keys(group_slots).length > 0 ? { ...rest, group_slots } : rest
}
