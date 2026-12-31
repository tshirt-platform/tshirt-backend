import type { DesignSide } from "@tshirt-platform/shared"

type NamedJob = {
  side?: DesignSide | null
  garment_size?: string | null
  color_name?: string | null
  supplier_color_code?: string | null
}

/** Upper-case letters and digits only: "Xám đậm" -> "XAMDAM", "BLK-01" -> "BLK01" */
export function fileToken(value: string): string {
  return value
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
}

export function colorToken(job: Pick<NamedJob, "color_name" | "supplier_color_code">): string {
  return fileToken(job.supplier_color_code || job.color_name || "") || "NOCOLOR"
}

/** The start of every print file's name: {order}-{item}-{size}-{colour}-{side}. The renderer takes 120 characters */
export function printName(orderNo: string, itemNo: number, job: NamedJob): string {
  const size = fileToken(job.garment_size ?? "").slice(0, 20) || "NOSIZE"
  const order = fileToken(orderNo).slice(0, 40) || "ORDER"
  return `${order}-${itemNo}-${size}-${colorToken(job).slice(0, 30)}-${job.side ?? "front"}`
}

export function proofFileName(job: NamedJob): string {
  return `proof-${job.side ?? "front"}.jpg`
}

type JobRef = { id: string; order_item_id?: string | null; created_at?: Date | string | null }

/** 1-based position of a job's line item among the order's line items, by creation order */
export function itemNumber(jobs: JobRef[], job: JobRef): number {
  const time = (j: JobRef) => (j.created_at ? new Date(j.created_at).getTime() : 0)
  const ordered = [...jobs].sort((a, b) => time(a) - time(b) || a.id.localeCompare(b.id))
  const items: string[] = []
  for (const j of ordered) {
    const key = j.order_item_id ?? j.id
    if (!items.includes(key)) items.push(key)
  }
  const index = items.indexOf(job.order_item_id ?? job.id)
  return index === -1 ? 1 : index + 1
}
