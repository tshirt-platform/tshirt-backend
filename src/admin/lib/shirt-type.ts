import type { ShirtType } from "@tshirt-platform/shared"

/** For products whose configuration does not say; the storefront guesses the same way */
export function inferShirtType(handle: string | null | undefined): ShirtType {
  const h = (handle ?? "").toLowerCase()
  if (h.includes("hoodie")) return "hoodie"
  if (h.includes("polo")) return "polo"
  return "tshirt"
}
