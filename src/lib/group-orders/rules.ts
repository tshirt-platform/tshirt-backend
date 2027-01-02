import { parseGroupMember, type GroupMember } from "@tshirt-platform/shared"
import type { Refused } from "../refusal"
import { extractDesignItems } from "../../workflows/steps/extract-design-data"

export interface GroupLine {
  id?: string
  title?: string | null
  product_title?: string | null
  quantity?: unknown
  metadata?: Record<string, unknown> | null
}

export const BROKEN: Refused = { code: "group_broken", message: "Có áo trong nhóm bị thiếu thiết kế hoặc thông tin. Hãy mở lại nhóm áo và lưu lần nữa." }

const tooLarge = (most: number): Refused => ({
  code: "group_too_large", message: `Một nhóm đặt được tối đa ${most} cái. Cần nhiều hơn, hãy liên hệ cửa hàng.`, values: { most },
})
const needsDeposit = (from: number): Refused => ({
  code: "group_needs_deposit", message: `Nhóm từ ${from} cái trở lên phải chuyển khoản hoặc đặt cọc trước. Hãy chọn cách thanh toán khác.`, values: { from },
})

const withoutDesign = (title: string): Refused => ({
  code: "design_missing", message: `“${title}” chưa có thiết kế. Hãy bỏ món này khỏi giỏ rồi thiết kế lại.`, values: { title },
})

/** Why these lines cannot be printed, in a group or not: every product of the shop is sold with a design on it */
export function designRefusal(lines: GroupLine[]): Refused | null {
  for (const { id = "", metadata, title, product_title } of lines) {
    try {
      extractDesignItems({ id: "", items: [{ id, metadata }] })
    } catch {
      return withoutDesign(product_title || title || "Món trong giỏ")
    }
  }
  return null
}

/** The pieces of every group among these lines */
export function groupsOf(lines: GroupLine[]): Map<string, { members: GroupMember[]; pieces: number }> {
  const groups = new Map<string, { members: GroupMember[]; pieces: number }>()
  for (const { metadata, quantity } of lines) {
    const member = parseGroupMember(metadata?.group)
    if (!member) continue
    const group = groups.get(member.id) ?? { members: [], pieces: 0 }
    groups.set(member.id, { members: [...group.members, member], pieces: group.pieces + Number(quantity ?? 1) })
  }
  return groups
}

/**
 * Why these lines cannot be made, or null. A single line without its design would leave the whole order without print
 * jobs, and two pieces in the same place of a group could be packed for the wrong person.
 */
export function groupRefusal(lines: GroupLine[], most: number): Refused | null {
  const grouped = lines.filter((l) => l.metadata?.group !== undefined && l.metadata.group !== null)
  if (grouped.some((l) => parseGroupMember(l.metadata?.group) === null)) return BROKEN
  try {
    extractDesignItems({ id: "", items: grouped.map((l) => ({ id: l.id ?? "", metadata: l.metadata })) })
  } catch {
    return BROKEN
  }
  for (const { metadata } of grouped) {
    const sides = (metadata?.designs as { side?: unknown }[] | undefined)?.map((d) => d.side) ?? []
    if (new Set(sides).size < sides.length) return BROKEN
    const member = parseGroupMember(metadata?.group)
    if (member?.kind === "names" && !member.print_name && !member.print_number) return BROKEN
  }
  for (const { members, pieces } of groupsOf(grouped).values()) {
    if (new Set(members.map((m) => m.no)).size < members.length || new Set(members.map((m) => m.kind)).size > 1) return BROKEN
    // One design in many sizes is one set of files, however many are ordered
    if (pieces > most && members[0].kind !== "sizes") return tooLarge(most)
  }
  return null
}

/**
 * Why a group cannot be paid on delivery: what was printed for these people cannot be sold to others. Without a way to
 * pay in advance the shop takes the risk, and 0 pieces switches the rule off.
 */
export function depositRefusal(lines: GroupLine[], from: number, method: string | null, offered: readonly string[]): Refused | null {
  if (from === 0 || method !== "cod" || !offered.some((m) => m !== "cod")) return null
  return [...groupsOf(lines).values()].some((g) => g.pieces >= from) ? needsDeposit(from) : null
}
