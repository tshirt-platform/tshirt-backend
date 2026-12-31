import { z } from "zod"
import { PROVIDERS, type SavedBucket } from "../design-storage"
import { isPrivateHost, resolvesToPrivate } from "../public-host"

export const SECRET_NAMES = ["access_key_id", "secret_access_key"] as const
export type SecretName = (typeof SECRET_NAMES)[number]
export type StorageField = "endpoint" | "bucket" | "region" | "public_url" | SecretName
export type FieldErrors = Partial<Record<StorageField, string>>

const text = z.string().trim().max(500)

/** What the admin page sends. A key left empty means: keep the one that is saved */
export const storageFormSchema = z.object({
  provider: z.enum(PROVIDERS),
  /** For R2 the account id is enough */
  endpoint: text.default(""),
  bucket: text.default(""),
  region: text.default(""),
  public_url: text.default(""),
  access_key_id: text.default(""),
  secret_access_key: text.default(""),
  /** Save although the connection test fails */
  force: z.boolean().default(false),
})
export type StorageForm = z.infer<typeof storageFormSchema>

type Checked = { url: URL; error?: undefined } | { url?: undefined; error: string }

/** Https and a public host; development may also use a server on this machine */
function checkAddress(raw: string, production: boolean): Checked {
  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return { error: "Địa chỉ này không đúng dạng. Hãy chép lại nguyên địa chỉ, ví dụ https://files.tenshop.vn" }
  }
  if (url.protocol !== "https:" && (production || url.protocol !== "http:")) {
    return { error: "Địa chỉ phải bắt đầu bằng https://" }
  }
  if (url.username || url.password || url.search || url.hash) {
    return { error: "Chỉ nhập địa chỉ, bỏ phần sau dấu ? hoặc # và phần đăng nhập" }
  }
  if (production && isPrivateHost(url.hostname)) {
    return { error: "Đây là địa chỉ trong mạng nội bộ, khách không mở được. Hãy dùng địa chỉ công khai" }
  }
  return { url }
}

const R2_HOST = /(^|\.)r2\.cloudflarestorage\.com$/
const ACCOUNT_ID = /^[0-9a-f]{32}$/i
const BUCKET_NAME = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/

function readEndpoint(form: StorageForm, production: boolean): { endpoint: string | null; error?: string } {
  if (form.provider === "r2") {
    if (!form.endpoint) return { endpoint: null, error: "Hãy nhập Account ID" }
    if (ACCOUNT_ID.test(form.endpoint)) return { endpoint: `https://${form.endpoint.toLowerCase()}.r2.cloudflarestorage.com` }
  } else if (!form.endpoint) {
    return { endpoint: null } // Amazon itself: the region says where
  }
  const { url, error } = checkAddress(form.endpoint, production)
  if (form.provider === "r2" && (!url || !R2_HOST.test(url.hostname))) {
    return { endpoint: null, error: "Account ID gồm 32 chữ số và chữ cái a-f. Cũng có thể dán địa chỉ S3 API có đuôi .r2.cloudflarestorage.com" }
  }
  // Cloudflare shows this address with the bucket's name behind it; the client adds that itself
  return url ? { endpoint: url.origin } : { endpoint: null, error }
}

function readPublicUrl(form: StorageForm, endpoint: string | null, production: boolean): { address: string | null; error?: string } {
  if (!form.public_url) {
    // Amazon buckets have a known public address of their own
    return form.provider === "s3" && !form.endpoint ? { address: null } : { address: null, error: "Hãy nhập địa chỉ công khai của bucket" }
  }
  const { url, error } = checkAddress(form.public_url, production)
  if (!url) return { address: null, error }
  if (R2_HOST.test(url.hostname)) {
    return { address: null, error: "Đây là địa chỉ S3 API, chỉ máy chủ dùng được. Hãy lấy địa chỉ có đuôi r2.dev hoặc tên miền riêng" }
  }
  if (form.provider === "r2" && endpoint === url.origin) return { address: null, error: "Địa chỉ công khai phải khác địa chỉ S3 API" }
  return { address: url.href.replace(/\/+$/, "") }
}

/** Turns the form into what is stored, or says per field what to correct */
export async function readForm(
  form: StorageForm,
  production = process.env.NODE_ENV === "production"
): Promise<{ bucket: SavedBucket; errors: FieldErrors }> {
  const errors: FieldErrors = {}
  const { endpoint, error: endpointError } = readEndpoint(form, production)
  if (endpointError) errors.endpoint = endpointError
  const { address, error: addressError } = readPublicUrl(form, endpoint, production)
  if (addressError) errors.public_url = addressError

  if (!form.bucket) errors.bucket = "Hãy nhập tên bucket"
  else if (!BUCKET_NAME.test(form.bucket)) errors.bucket = "Tên bucket chỉ có chữ thường, số, dấu gạch ngang, dài từ 3 đến 63 ký tự"

  // R2 has one region only, and its form has no field to correct another one in
  const region = form.provider === "r2" ? "auto" : form.region
  if (!region && !form.endpoint) errors.region = "Hãy nhập khu vực, ví dụ ap-southeast-1"
  else if (region && !/^[a-z0-9-]{1,40}$/.test(region)) errors.region = "Khu vực chỉ có chữ thường, số và dấu gạch ngang"

  for (const name of SECRET_NAMES) {
    if (/\s/.test(form[name])) errors[name] = "Khóa không có khoảng trắng. Hãy chép lại"
  }

  if (production) {
    const inside = "Tên miền này đang trỏ vào mạng nội bộ. Hãy dùng địa chỉ công khai"
    if (endpoint && !errors.endpoint && (await resolvesToPrivate(new URL(endpoint).hostname))) errors.endpoint = inside
    if (address && !errors.public_url && (await resolvesToPrivate(new URL(address).hostname))) errors.public_url = inside
  }
  return {
    bucket: { provider: form.provider, endpoint, name: form.bucket, region: region || "us-east-1", public_url: address, path_style: endpoint !== null },
    errors,
  }
}
