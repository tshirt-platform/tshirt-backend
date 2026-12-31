import type ShopSettingsService from "../../modules/shop-settings/service"
import {
  bucketAddress, envBucket, forgetDesignStorage, localAddress, placesBefore, planStorage, readStorageSetting, savedToS3,
  STORAGE_SETTING, type FormerPlace, type Provider, type SavedStorage, type StorageSetting, type StorageSource,
} from "../design-storage"
import { readForm, SECRET_NAMES, type FieldErrors, type StorageForm } from "./form"
import { probeStorage, type ProbeResult } from "./probe"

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
  /** Older files are still read from here */
  former: FormerPlace[]
  production: boolean
}

export type SaveOutcome =
  | { kind: "saved"; test: ProbeResult }
  | { kind: "invalid"; errors: FieldErrors }
  | { kind: "failed"; test: ProbeResult }

export async function viewStorage(service: Service, env: NodeJS.ProcessEnv = process.env): Promise<StorageView> {
  const [found, row] = [await readStorageSetting(service), await service.describe(STORAGE_SETTING)]
  const plan = planStorage(found?.setting ?? null, env)
  const saved = found?.setting.saved
  const fromEnv = envBucket(env)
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
    former: placesBefore(found?.setting ?? null, env).filter((p) => p.address !== inUse),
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
  return { bucket, result: await probeStorage(savedToS3(bucket, secrets)) }
}

export async function testStorage(service: Service, form: StorageForm): Promise<{ errors: FieldErrors } | { test: ProbeResult }> {
  const tested = await test(form, (await readStorageSetting(service))?.setting ?? null)
  return tested.errors ? { errors: tested.errors } : { test: tested.result }
}

/** Tests first: settings that do not work are only kept when the shop insists */
export async function saveStorage(service: Service, form: StorageForm): Promise<SaveOutcome> {
  const setting = (await readStorageSetting(service))?.setting ?? null
  const tested = await test(form, setting)
  if (tested.errors) return { kind: "invalid", errors: tested.errors }
  if (!tested.result.ok && !form.force) return { kind: "failed", test: tested.result }

  const value: SavedStorage = { bucket: tested.bucket, checked: tested.result.ok, previous: placesBefore(setting) }
  await service.save(STORAGE_SETTING, value, {
    access_key_id: form.access_key_id || undefined,
    secret_access_key: form.secret_access_key || undefined,
  })
  forgetDesignStorage()
  return { kind: "saved", test: tested.result }
}

/** Back to the environment. The keys go, the addresses of the files stored so far stay */
export async function dropStorage(service: Service): Promise<void> {
  const setting = (await readStorageSetting(service))?.setting
  if (!setting) return
  const value: SavedStorage = { bucket: null, checked: false, previous: placesBefore(setting) }
  await service.save(STORAGE_SETTING, value, { access_key_id: null, secret_access_key: null })
  forgetDesignStorage()
}
