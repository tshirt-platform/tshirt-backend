import type { Refusal } from "../../modules/ai-picture/service"
import type { Failure } from "./provider"

const RESTING = "Công cụ tạo ảnh đang tạm nghỉ. Bạn có thể dùng ảnh của mình hoặc chọn mẫu có sẵn."
const AGAIN = "Chưa tạo được ảnh. Hãy thử lại."

/** To the customer. What only the shop can repair is not their problem, so it is not explained */
export const FAILURE_MESSAGE: Record<Failure, string> = {
  refused: "Mô tả này không tạo ảnh được. Hãy tránh thương hiệu, người có thật và nội dung nhạy cảm, rồi mô tả lại.",
  busy: "Đang có nhiều người tạo ảnh. Hãy thử lại sau một phút.",
  timeout: "Ảnh vẽ lâu quá nên đã dừng. Hãy thử lại, hoặc mô tả ngắn hơn.",
  no_credit: RESTING,
  bad_key: RESTING,
  failed: AGAIN,
  lost: AGAIN,
  storage: AGAIN,
}

/** To the admin, for what stops the tool for everyone */
export const ADMIN_MESSAGE: Record<Failure, string> = {
  refused: "Dịch vụ từ chối yêu cầu này.",
  busy: "Dịch vụ đang quá tải hoặc tài khoản chạm giới hạn tốc độ. Hãy thử lại sau ít phút.",
  timeout: "Dịch vụ không trả lời kịp. Hãy thử lại sau ít phút.",
  no_credit: "Tài khoản ở dịch vụ tạo ảnh đã hết tiền. Hãy nạp thêm.",
  bad_key: "Dịch vụ không nhận khoá này. Hãy tạo khoá mới rồi dán lại.",
  failed: "Dịch vụ báo lỗi. Hãy thử lại sau ít phút.",
  lost: "Máy chủ khởi động lại khi đang tạo ảnh.",
  storage: "Không lưu được ảnh. Hãy kiểm tra Cài đặt > Lưu trữ file.",
}

export const REFUSAL_MESSAGE: Record<Refusal, string> = {
  still_running: "Ảnh bạn yêu cầu trước đó vẫn đang được vẽ. Hãy đợi xong rồi tạo tiếp.",
  busy: FAILURE_MESSAGE.busy,
  shop_limit: "Hôm nay cửa hàng đã hết lượt tạo ảnh. Mời bạn quay lại vào ngày mai, hoặc chọn mẫu có sẵn.",
  customer_limit: "Bạn đã dùng hết lượt tạo ảnh hôm nay. Mời bạn quay lại vào ngày mai, hoặc chọn mẫu có sẵn.",
  network_limit: "Mạng bạn đang dùng đã hết lượt tạo ảnh hôm nay. Mời bạn quay lại vào ngày mai, hoặc chọn mẫu có sẵn.",
  address_limit: "Mạng bạn đang dùng đã tạo ảnh nhiều lần trong một giờ qua. Hãy thử lại sau.",
}

export const isFailure = (v: string | null): v is Failure => v !== null && v in FAILURE_MESSAGE
