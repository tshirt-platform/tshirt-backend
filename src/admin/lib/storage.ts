import type { FieldErrors, StorageField } from "../../lib/storage-settings/form"
import type { ProbeResult, ProbeStep } from "../../lib/storage-settings/probe"
import type { StorageView } from "../../lib/storage-settings/settings"

export type { FieldErrors, ProbeResult, ProbeStep, StorageField, StorageView }

export type StorageInput = Record<StorageField, string> & { provider: "r2" | "s3" }

export type Answer = { storage?: StorageView; test?: ProbeResult; errors?: FieldErrors; message?: string }

const URL = "/admin/storage-settings"

/** Refused settings are an answer to show on the form, not a failure */
async function send(method: string, path = "", body?: unknown): Promise<Answer> {
  const res = await fetch(`${URL}${path}`, {
    method,
    credentials: "include",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  })
  const answer = (await res.json().catch(() => null)) as Answer | null
  if (answer && (res.ok || answer.errors || answer.test)) return answer
  throw new Error(res.status === 401 ? "Phiên đăng nhập đã hết. Hãy đăng nhập lại" : answer?.message ?? `Thao tác thất bại (${res.status})`)
}

export async function loadStorage(): Promise<StorageView> {
  const res = await fetch(URL, { credentials: "include" })
  if (!res.ok) throw new Error(`Không đọc được cài đặt lưu trữ (${res.status})`)
  return res.json()
}

export const testStorage = (input: StorageInput) => send("POST", "/check", input)
export const saveStorage = (input: StorageInput, force: boolean) => send("PUT", "", { ...input, force })
export const dropStorage = () => send("DELETE")
export const forgetPlace = (address: string) => send("DELETE", "/former", { address })

/** What is known already: the saved settings, else the environment's. Keys are never sent here, so they start empty */
export function firstInput(view: StorageView): StorageInput {
  const known = view.saved ?? view.environment
  const provider = view.saved?.provider ?? (known && !known.endpoint.includes(".r2.cloudflarestorage.com") ? "s3" : "r2")
  return {
    provider,
    endpoint: known?.endpoint ?? "",
    bucket: known?.bucket ?? "",
    region: provider === "s3" ? (known?.region ?? "") : "",
    public_url: known?.public_url ?? "",
    access_key_id: "",
    secret_access_key: "",
  }
}
