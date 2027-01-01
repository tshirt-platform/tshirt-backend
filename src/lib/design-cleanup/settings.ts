import { z } from "zod"
import { isPrivateHost } from "../public-host"
import { shopSettings, type Scope } from "../transfer/deps"
import { DEFAULT_DAYS, MAX_DAYS, MIN_DAYS } from "./plan"

export const CLEANUP_SETTING = "design_cleanup"
/** Kept apart, so that the job never writes over what an admin is saving */
export const CLEANUP_RESULT = "design_cleanup_result"

export const cleanupSchema = z.object({
  enabled: z.boolean({ required_error: "Thiếu trạng thái bật tắt." }),
  days: z.number({ required_error: "Thiếu số ngày.", invalid_type_error: "Số ngày phải là số." }).int("Số ngày phải là số nguyên.")
    .min(MIN_DAYS, `Giữ ít nhất ${MIN_DAYS} ngày.`).max(MAX_DAYS, `Giữ nhiều nhất ${MAX_DAYS} ngày.`),
})
export type Cleanup = z.infer<typeof cleanupSchema> & {
  /** The address of the server it was switched on at */
  address: string | null
}

const resultSchema = z.object({
  at: z.string(), designs: z.number(), files: z.number(), bytes: z.number(), failed: z.number(),
  /** Why nothing was removed, or why the run ended early */
  problem: z.string().nullable(),
})
export type CleanupResult = z.infer<typeof resultSchema>

export interface CleanupView {
  enabled: boolean
  days: number
  /** Switched on at another server, whose copy of the settings this is */
  elsewhere: boolean
  /** Why it cannot run on this server */
  blocked: string | null
  last: CleanupResult | null
}

/** A copy of the live database on a test server may come with the keys of the live bucket, but never with its address */
export const ownAddress = (env: NodeJS.ProcessEnv = process.env): string => (env.BACKEND_PUBLIC_URL || "http://localhost:9000").replace(/\/+$/, "")

/**
 * Two servers that were never told their address look the same, and one of them may be a copy of the other. So in
 * production only a server with an address of its own removes files
 */
export function hasOwnAddress(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV !== "production") return true
  const address = env.BACKEND_PUBLIC_URL?.trim() ?? ""
  return URL.canParse(address) && !isPrivateHost(new URL(address).hostname)
}
export const NO_ADDRESS = "Máy chủ chưa khai báo địa chỉ công khai của mình nên chưa bật được. Người quản trị kỹ thuật cần đặt BACKEND_PUBLIC_URL."

export async function readCleanup(scope: Scope): Promise<Cleanup> {
  const value = (await shopSettings(scope).describe(CLEANUP_SETTING))?.value
  const parsed = cleanupSchema.safeParse(value)
  // Anything that cannot be read means off: removing files is never a guess
  if (!parsed.success) return { enabled: false, days: DEFAULT_DAYS, address: null }
  return { ...parsed.data, address: typeof value?.address === "string" ? value.address : null }
}

export const saveCleanup = (scope: Scope, { enabled, days }: z.infer<typeof cleanupSchema>): Promise<void> =>
  shopSettings(scope).save(CLEANUP_SETTING, { enabled, days, address: enabled ? ownAddress() : null })

export async function lastResult(scope: Scope): Promise<CleanupResult | null> {
  const parsed = resultSchema.safeParse((await shopSettings(scope).describe(CLEANUP_RESULT))?.value)
  return parsed.success ? parsed.data : null
}

export const saveResult = (scope: Scope, result: CleanupResult): Promise<void> => shopSettings(scope).save(CLEANUP_RESULT, { ...result })

export async function viewCleanup(scope: Scope): Promise<CleanupView> {
  const [{ enabled, days, address }, last] = await Promise.all([readCleanup(scope), lastResult(scope)])
  return { enabled, days, elsewhere: enabled && address !== ownAddress(), blocked: hasOwnAddress() ? null : NO_ADDRESS, last }
}
