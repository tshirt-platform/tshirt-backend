import type { Place } from "./together"

type Group = NonNullable<Place["group"]>

/** "Nhóm 1 (Nhà mình)" */
export const groupTitle = ({ group_no, label }: Pick<Group, "group_no" | "label">): string => `Nhóm ${group_no}${label ? ` (${label})` : ""}`

/** Who it is for and what is printed for them: "Mẹ", "PHƯƠNG THẢO · số 07" */
export const wearerText = ({ member, print_name, print_number }: Pick<Group, "member" | "print_name" | "print_number">): string =>
  [...new Set([member, print_name])].filter(Boolean).concat(print_number ? [`số ${print_number}`] : []).join(" · ")
