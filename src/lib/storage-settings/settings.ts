import type ShopSettingsService from "../../modules/shop-settings/service"
import {
  bucketAddress, envBucket, forgetDesignStorage, localAddress, placesBefore, planStorage, readStorageSetting, savedToS3,
  STORAGE_SETTING, type FormerPlace, type Provider, type SavedStorage, type StorageSetting, type StorageSource,
} from "../design-storage"
import { readForm, SECRET_NAMES, type FieldErrors, type StorageForm } from "./form"
import { probeBucket, type ProbeResult } from "./probe"

type Service = Pick<ShopSettingsService, "describe" | "read" | "save">

export interface StorageView {
  /** Where new files go right now */
  source: StorageSource
  bucket: string | null
  address: string | null
  saved: {
    provider: Provider
    endpoint: string
    bucket: string
    region: string
    public_url: string
    /** How each stored key ends */
    secrets: Record<string, string>
    checked: boolean
    updated_at: string
  } | null
  /** The saved keys can no longer be decrypted */
  locked: boolean
  environment: { bucket: string; endpoint: string; region: string; public_url: string } | null
  /** Older files are still read from here. The environment's bucket and the disk cannot be forgotten in the admin */
  former: (FormerPlace & { removable: boolean })[]
  production: boolean
}

export const STALE_MESSAGE = "Có người khác vừa đổi cài đặt này. Hãy tải lại trang rồi làm lại"

export type SaveOutcome =
  | { kind: "saved"; test: ProbeResult }
  | { kind: "invalid"; errors: FieldErrors }
  | { kind: "failed"; test: ProbeResult }
  /** Somebody else saved while this was being tested */
  | { kind: "stale" }

export async function viewStorage(service: Service, env: NodeJS.ProcessEnv = process.env): Promise<StorageView> {
  const [found, row] = [await readStorageSetting(service), await service.describe(STORAGE_SETTING)]
  const plan = planStorage(found?.setting ?? null, env)
  const saved = found?.setting.saved
  const fromEnv = envBucket(env)
  const remembered = new Set((saved?.previous ?? []).map((p) => p.address))
  const fixed = fromEnv ? [bucketAddress(fromEnv)] : []
  const address = plan.bucket ? bucketAddress(plan.bucket) : null
  const inUse = address ?? (plan.source === "local" ? localAddress(env) : null)
  return {
    source: plan.source,
    bucket: plan.bucket?.bucket ?? null,
    address,
    saved: saved?.bucket
      ? {
          provider: saved.bucket.provider,
          endpoint: saved.bucket.endpoint ?? "",
          bucket: saved.bucket.name,
          region: saved.bucket.region,
          public_url: saved.bucket.public_url ?? "",
          secrets: row?.secrets ?? {},
          checked: saved.checked,
          updated_at: row?.updated_at ?? "",
        }
      : null,
    locked: plan.locked,
    environment: fromEnv && {
      bucket: fromEnv.bucket, endpoint: fromEnv.endpoint ?? "", region: fromEnv.region, public_url: fromEnv.publicUrl ?? "",
    },
    former: placesBefore(found?.setting ?? null, env)
      .filter((p) => p.address !== inUse)
      .map((p) => ({ ...p, removable: p.kind === "bucket" && remembered.has(p.address) && !fixed.includes(p.address) })),
    production: env.NODE_ENV === "production",
  }
}

async function test(form: StorageForm, setting: StorageSetting | null) {
  const { bucket, errors } = await readForm(form)
  const secrets: Record<string, string> = {}
  for (const name of SECRET_NAMES) {
    secrets[name] = form[name] || (setting?.secrets[name] ?? "")
    if (!secrets[name] && !errors[name]) errors[name] = "Hãy nhập khóa này"
  }
  if (Object.keys(errors).length > 0) return { errors }
  const { result, pathStyle } = await probeBucket(savedToS3(bucket, secrets))
  return { bucket: { ...bucket, path_style: pathStyle }, result }
}

export async function testStorage(service: Service, form: StorageForm): Promise<{ errors: FieldErrors } | { test: ProbeResult }> {
  const tested = await test(form, (await readStorageSetting(service))?.setting ?? null)
  return tested.errors ? { errors: tested.errors } : { test: tested.result }
}

let writing: Promise<unknown> = Promise.resolve()

/** Reads the row again and writes, one request at a time, so nothing gets between the two on this server */
async function saveUnlessChanged(service: Service, version: string | undefined, write: () => Promise<unknown>): Promise<boolean> {
  const mine = writing.then(async () => {
    if ((await readStorageSetting(service))?.version !== version) return false
    await write()
    forgetDesignStorage()
    return true
  })
  writing = mine.catch(() => undefined)
  return mine
}

/** A bucket that was saved unchecked may work by now, and then its files must not be forgotten */
async function recheck(setting: StorageSetting | null): Promise<StorageSetting | null> {
  const bucket = setting?.saved.bucket
  if (!setting || !bucket || setting.saved.checked || setting.locked) return setting
  const { result } = await probeBucket(savedToS3(bucket, setting.secrets))
  return result.ok ? { ...setting, saved: { ...setting.saved, checked: true } } : setting
}

/** Tests first: settings that do not work are only kept when the shop insists */
export async function saveStorage(service: Service, form: StorageForm): Promise<SaveOutcome> {
  const before = await readStorageSetting(service)
  const setting = await recheck(before?.setting ?? null)
  const tested = await test(form, setting)
  if (tested.errors) return { kind: "invalid", errors: tested.errors }
  if (!tested.result.ok && !form.force) return { kind: "failed", test: tested.result }

  const value: SavedStorage = { bucket: tested.bucket, checked: tested.result.ok, previous: placesBefore(setting) }
  // The tests took seconds. Writing over a newer row would lose a former place, or mix its keys with these
  const saved = await saveUnlessChanged(service, before?.version, () =>
    service.save(STORAGE_SETTING, value, {
      access_key_id: form.access_key_id || undefined,
      secret_access_key: form.secret_access_key || undefined,
    })
  )
  return saved ? { kind: "saved", test: tested.result } : { kind: "stale" }
}

/** Back to the environment. The keys go, the addresses of the files stored so far stay */
export async function dropStorage(service: Service): Promise<"done" | "stale"> {
  const before = await readStorageSetting(service)
  if (!before) return "done"
  const setting = await recheck(before.setting)
  const value: SavedStorage = { bucket: null, checked: false, previous: placesBefore(setting) }
  const saved = await saveUnlessChanged(service, before.version, () =>
    service.save(STORAGE_SETTING, value, { access_key_id: null, secret_access_key: null })
  )
  return saved ? "done" : "stale"
}

/** The shop knows best: a bucket that is gone or sold on must not be asked for files any more */
export async function forgetPlace(service: Service, address: string): Promise<"done" | "stale"> {
  const before = await readStorageSetting(service)
  if (!before) return "done"
  const { saved } = before.setting
  const previous = saved.previous.filter((p) => p.kind !== "bucket" || p.address !== address)
  const written = await saveUnlessChanged(service, before.version, () => service.save(STORAGE_SETTING, { ...saved, previous }))
  return written ? "done" : "stale"
}
