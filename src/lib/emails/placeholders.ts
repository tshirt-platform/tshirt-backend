/** What a shop may put between braces in an email, and what it says in the preview */
export const PLACEHOLDERS = {
  ten_khach: { label: "Tên khách", sample: "Nguyễn Thị Mai" },
  ma_don: { label: "Mã đơn", sample: "#128" },
  ngay_dat: { label: "Ngày đặt", sample: "12/05/2026" },
  san_pham: { label: "Các sản phẩm trong đơn", sample: "" },
  tong_tien: { label: "Tổng tiền", sample: "438.000 ₫" },
  cach_tra_tien: { label: "Câu nói khách trả tiền thế nào", sample: "Bạn chuyển khoản 219.000 ₫ tiền cọc thì cửa hàng bắt đầu in. Phần còn lại 219.000 ₫ trả khi nhận hàng." },
  tien_khi_nhan: { label: "Câu nói khách còn trả bao nhiêu khi nhận hàng", sample: "Khi nhận hàng bạn trả 219.000 ₫." },
  da_nhan: { label: "Số tiền đã nhận", sample: "219.000 ₫" },
  con_thieu: { label: "Số tiền còn phải chuyển", sample: "219.000 ₫" },
  ma_van_don: { label: "Mã vận đơn", sample: "GHN12345678" },
  tien_tra_lai: { label: "Câu nói cửa hàng trả lại bao nhiêu", sample: "Cửa hàng sẽ chuyển khoản trả lại bạn 219.000 ₫." },
  link_don: { label: "Trang theo dõi đơn", sample: "" },
  link_chuyen_khoan: { label: "Trang chuyển khoản của đơn", sample: "" },
  link_quan_tri: { label: "Đơn này trong trang quản trị", sample: "" },
  ten_cua_hang: { label: "Tên cửa hàng", sample: "" },
  dien_thoai_khach: { label: "Số điện thoại khách", sample: "0912 345 678" },
  email_khach: { label: "Email khách", sample: "mai@example.com" },
  dia_chi_giao: { label: "Địa chỉ giao", sample: "12 Hàng Bài, Phường Cửa Nam, Hà Nội" },
  ghi_chu: { label: "Ghi chú của khách", sample: "Ghi chú: giao giờ hành chính." },
} as const

export type Placeholder = keyof typeof PLACEHOLDERS
export const LINKS: readonly Placeholder[] = ["link_don", "link_chuyen_khoan", "link_quan_tri"]
/** Stands for a list, so it needs a line of its own in the body */
export const LIST: Placeholder = "san_pham"

export const isPlaceholder = (name: string): name is Placeholder => Object.prototype.hasOwnProperty.call(PLACEHOLDERS, name)

/** Anything in braces counts, so that a slip such as {Tên khách} is found too */
export const IN_BRACES = /\{([^{}\n]{0,60})\}/g

export const namesIn = (text: string): string[] => [...text.matchAll(IN_BRACES)].map((m) => m[1])

/** Why a subject or body cannot be used, or null */
export function templateProblem(part: "subject" | "body", text: string, allowed: readonly Placeholder[]): string | null {
  const unknown = namesIn(text).find((name) => !allowed.some((a) => a === name))
  if (unknown !== undefined) return `Không có phần điền sẵn {${unknown}} trong mail này. Hãy chọn trong danh sách bên dưới ô nội dung.`
  if (part === "subject" && namesIn(text).some((name) => name === LIST || LINKS.some((l) => l === name))) {
    return "Tiêu đề không chứa được link hay danh sách sản phẩm."
  }
  return null
}
