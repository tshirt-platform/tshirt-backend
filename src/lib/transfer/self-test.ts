import { sign } from "./signature"

const LOCAL = /^https?:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/i

type AddressedRequest = { protocol: string; get(name: string): string | undefined }

/** Where SePay has to call. BACKEND_PUBLIC_URL wins, since a proxy may hide the address people use */
export function webhookAddress(req: AddressedRequest): string {
  const base = process.env.BACKEND_PUBLIC_URL || `${req.protocol}://${req.get("host") ?? "localhost:9000"}`
  return `${base.replace(/\/+$/, "")}/webhooks/sepay`
}

export type TestResult = { ok: boolean; message: string }

async function post(url: string, key: string): Promise<{ status: number; success: boolean }> {
  // Number 0 is what SePay's own test button sends: it is checked like a real one and then thrown away
  const body = JSON.stringify({
    id: 0, gateway: "Test", transactionDate: "2026-01-01 00:00:00", accountNumber: "0", subAccount: "", code: null,
    content: "KIEM TRA", transferType: "in", description: "", transferAmount: 0, accumulated: 0, referenceCode: "",
  })
  const timestamp = String(Math.floor(Date.now() / 1000))
  const res = await fetch(url, {
    method: "POST", body, redirect: "manual", signal: AbortSignal.timeout(10_000),
    headers: { "Content-Type": "application/json", "X-SePay-Timestamp": timestamp, "X-SePay-Signature": sign(key, timestamp, body) },
  })
  const answer = (await res.json().catch(() => null)) as { success?: unknown } | null
  return { status: res.status, success: answer?.success === true }
}

/** Calls the shop's own webhook address the way SePay would, once with the right key and once with a wrong one */
export async function testWebhook(url: string, key: string): Promise<TestResult> {
  let good: Awaited<ReturnType<typeof post>>
  let bad: Awaited<ReturnType<typeof post>>
  try {
    good = await post(url, key)
    bad = await post(url, `${key}-sai`)
  } catch {
    return { ok: false, message: `Không gọi được địa chỉ ${url}. Kiểm tra tên miền và chứng chỉ HTTPS của máy chủ.` }
  }
  if (good.status !== 200 || !good.success) {
    return { ok: false, message: `Địa chỉ ${url} trả lời mã ${good.status}, đáng lẽ phải là 200. Có thể một lớp trung gian đang chặn hoặc sửa yêu cầu.` }
  }
  if (bad.status !== 401) return { ok: false, message: "Địa chỉ này nhận cả yêu cầu ký sai khoá. Đừng bật chuyển khoản, hãy báo người quản trị kỹ thuật." }
  if (LOCAL.test(url)) {
    return { ok: true, message: "Webhook hoạt động, nhưng đây là địa chỉ nội bộ nên SePay chưa gọi tới được. Cần chạy trên tên miền thật." }
  }
  return { ok: true, message: "Webhook hoạt động: nhận đúng khoá, chặn sai khoá. Bước còn lại là bấm “Gửi thử” trên my.sepay.vn để chắc SePay cũng gọi tới được." }
}
