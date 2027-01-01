import type { CleanupView } from "../../lib/design-cleanup/settings"
import { call, json } from "./api"

export type { CleanupView }
export interface CleanupCount {
  total: number
  designs: number
  files: number
  bytes: number
}

export async function fetchCleanup(): Promise<CleanupView> {
  return (await call("/admin/storage-settings/cleanup")).json()
}

export async function saveCleanup(enabled: boolean, days: number): Promise<CleanupView> {
  return (await call("/admin/storage-settings/cleanup", json("PUT", { enabled, days }))).json()
}

export async function countUnused(days: number): Promise<CleanupCount> {
  return (await call("/admin/storage-settings/cleanup/check", json("POST", { days }))).json()
}

/** 1.234.567 bytes as "1,2 MB" */
export function sizeOf(bytes: number): string {
  const [unit, by] = bytes >= 1e9 ? ["GB", 1e9] : bytes >= 1e6 ? ["MB", 1e6] : ["KB", 1e3]
  return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(bytes / Number(by))} ${unit}`
}
