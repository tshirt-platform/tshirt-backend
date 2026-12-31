import type { StorageField } from "./form"

export interface Problem {
  /** The value to look at, when the answer points at one */
  field: StorageField | null
  message: string
}

type S3Failure = { name?: string; code?: string; message?: string; $metadata?: { httpStatusCode?: number } }

const UNREACHABLE = /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ENETUNREACH|ETIMEDOUT|EPROTO|CERT|SSL|TimeoutError/i

/** What a bucket's refusal means to the person who typed the settings. R2, Amazon and the clones word it differently */
export function explainS3Error(error: unknown): Problem {
  const e = (typeof error === "object" && error !== null ? error : {}) as S3Failure
  const name = e.name ?? ""
  const status = e.$metadata?.httpStatusCode
  const said = `${name} ${e.code ?? ""} ${e.message ?? ""}`

  if (/NoSuchBucket|InvalidBucketName/i.test(said)) {
    return { field: "bucket", message: "Không có bucket nào tên như vậy trong tài khoản này. Hãy chép lại đúng tên bucket" }
  }
  if (/SignatureDoesNotMatch/i.test(said)) {
    return { field: "secret_access_key", message: "Secret Access Key không đúng. Hãy dán lại; nếu đã mất thì tạo API token mới, vì khóa này chỉ hiện một lần" }
  }
  if (/InvalidAccessKeyId|Credential access key|InvalidToken|Unauthorized/i.test(said) || status === 401) {
    return { field: "access_key_id", message: "Access Key ID không đúng hoặc đã bị xóa. Hãy chép lại mục Access Key ID, không phải mục Token value" }
  }
  if (/PermanentRedirect|AuthorizationHeaderMalformed|IllegalLocationConstraint|InvalidRegionName|region/i.test(said) || status === 301) {
    return { field: "region", message: "Bucket nằm ở khu vực khác. Hãy xem lại mục Khu vực" }
  }
  if (/AccessDenied|Forbidden/i.test(said) || status === 403) {
    return {
      field: "bucket",
      message: "Khóa đúng nhưng không được dùng bucket này. Hãy xem lại tên bucket, và quyền của API token phải là Object Read & Write cho đúng bucket đó",
    }
  }
  if (UNREACHABLE.test(said)) {
    return { field: "endpoint", message: "Không kết nối được tới kho lưu trữ. Hãy xem lại Account ID hoặc địa chỉ máy chủ" }
  }
  return { field: null, message: `Kho lưu trữ báo lỗi: ${(e.message || name || "không rõ").slice(0, 200)}` }
}

export function explainPublicStatus(status: number): Problem {
  if (status === 401 || status === 403) {
    return { field: "public_url", message: "Bucket chưa mở công khai nên khách không xem được ảnh. Hãy bật Public access cho bucket" }
  }
  if (status === 404) {
    return {
      field: "public_url",
      message: "Mở được địa chỉ công khai nhưng không thấy file vừa lưu. Hoặc bucket chưa bật Public access, hoặc đây là địa chỉ của bucket khác",
    }
  }
  if (status >= 300 && status < 400) {
    return { field: "public_url", message: "Địa chỉ công khai chuyển sang trang khác. Hãy nhập đúng địa chỉ cuối cùng, bắt đầu bằng https://" }
  }
  return { field: "public_url", message: `Địa chỉ công khai trả lời lỗi ${status}. Hãy thử lại sau ít phút hoặc xem lại địa chỉ` }
}

export const WRONG_CONTENT: Problem = {
  field: "public_url",
  message: "Địa chỉ công khai mở ra trang khác, không phải bucket này. Hãy chép lại địa chỉ trong phần Public access của bucket",
}

export const PUBLIC_UNREACHABLE: Problem = {
  field: "public_url",
  message: "Không mở được địa chỉ công khai. Hãy xem lại chính tả; tên miền vừa nối vào bucket có thể cần vài phút mới chạy",
}
