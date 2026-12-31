const PAGE = 100
const MAX_PAGES = 50
/** SePay allows three requests a second */
const PAUSE_MS = 400

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const apiUrl = () => (process.env.SEPAY_API_URL || "https://userapi.sepay.vn").replace(/\/+$/, "")

/** "2026-12-31 23:59:59" in Vietnam, which is how SePay reads a time */
export const vietnamStamp = (date: Date): string =>
  new Date(date.getTime() + 7 * 3600_000).toISOString().slice(0, 19).replace("T", " ")

export class SepayApiError extends Error {}

async function getPage(token: string, params: URLSearchParams, retried = false): Promise<{ data: unknown[]; more: boolean }> {
  const res = await fetch(`${apiUrl()}/v2/transactions?${params}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  }).catch(() => {
    throw new SepayApiError("Không kết nối được tới SePay. Hãy thử lại sau ít phút.")
  })
  if (res.status === 429 && !retried) {
    await wait(Math.min(30, Number(res.headers.get("retry-after")) || 2) * 1000)
    return getPage(token, params, true)
  }
  if (res.status === 401 || res.status === 403) throw new SepayApiError("SePay không nhận API Token này. Hãy tạo token mới trên my.sepay.vn rồi dán lại.")
  const body = (await res.json().catch(() => null)) as { data?: unknown; meta?: { pagination?: { has_more?: boolean } } } | null
  if (!res.ok || !Array.isArray(body?.data)) throw new SepayApiError(`SePay trả lời không như mong đợi (mã ${res.status}). Hãy thử lại sau.`)
  return { data: body.data, more: body.meta?.pagination?.has_more === true }
}

/** Every transaction since then, oldest first so that a run cut short leaves no hole behind it */
export async function* transactionsSince(token: string, from: Date): AsyncGenerator<unknown[]> {
  for (let page = 1; page <= MAX_PAGES; page++) {
    const params = new URLSearchParams({
      transaction_date_from: vietnamStamp(from), transaction_date_sort: "asc", per_page: String(PAGE), page: String(page),
    })
    const { data, more } = await getPage(token, params)
    yield data
    if (!more) return
    await wait(PAUSE_MS)
  }
  throw new SepayApiError("Có quá nhiều giao dịch để đối soát một lần. Phần còn lại sẽ được lấy ở lần sau.")
}
