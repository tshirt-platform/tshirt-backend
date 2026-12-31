/** Every value on the work order goes through here: customers influence most of them */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/** 152.4 -> "15,2 cm" */
export const cm = (mm: number): string => `${String(Math.round(mm) / 10).replace(".", ",")} cm`
