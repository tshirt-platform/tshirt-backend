import type { Placeholder } from "./placeholders"

export const KINDS = ["order_placed", "transfer_reminder", "paid", "printing", "shipped", "delivered", "cancelled", "new_order"] as const
export type Kind = (typeof KINDS)[number]
export const isKind = (v: unknown): v is Kind => (KINDS as readonly unknown[]).includes(v)

export interface KindInfo {
  label: string
  when: string
  to: "customer" | "shop"
  /** Whether it is on in a shop that has never changed it */
  on: boolean
  subject: string
  body: string
  placeholders: readonly Placeholder[]
}

const COMMON = ["ten_khach", "ma_don", "ngay_dat", "san_pham", "tong_tien", "link_don", "ten_cua_hang"] as const satisfies readonly Placeholder[]
const SEE_ORDER = "[Xem đơn hàng]({link_don})"

export const KIND_INFO: Record<Kind, KindInfo> = {
  order_placed: {
    label: "Đã nhận đơn", when: "Ngay khi khách đặt hàng.", to: "customer", on: true,
    subject: "Đã nhận đơn hàng {ma_don}",
    body: `Chào {ten_khach},

Cửa hàng đã nhận đơn **{ma_don}** của bạn.

{san_pham}

Tổng cộng: **{tong_tien}**

{cach_tra_tien}

[Chuyển khoản]({link_chuyen_khoan})

${SEE_ORDER}

Cửa hàng sẽ xem lại bản in rồi mới in. Nếu có chỗ nào chưa ổn, cửa hàng sẽ liên hệ với bạn.`,
    placeholders: [...COMMON, "cach_tra_tien", "link_chuyen_khoan"],
  },
  transfer_reminder: {
    label: "Nhắc chuyển khoản", when: "Một lần, khi đơn vẫn chưa nhận đủ tiền chuyển khoản.", to: "customer", on: false,
    subject: "Đơn hàng {ma_don} đang chờ chuyển khoản",
    body: `Chào {ten_khach},

Đơn **{ma_don}** còn cần chuyển **{con_thieu}** thì cửa hàng mới bắt đầu in.

[Chuyển khoản]({link_chuyen_khoan})

Nếu bạn vừa chuyển xong, hãy bỏ qua mail này.`,
    placeholders: [...COMMON, "con_thieu", "link_chuyen_khoan"],
  },
  paid: {
    label: "Đã nhận tiền", when: "Khi tiền cọc hoặc tiền chuyển khoản đã về đủ.", to: "customer", on: true,
    subject: "Đã nhận tiền cho đơn hàng {ma_don}",
    body: `Chào {ten_khach},

Cửa hàng đã nhận **{da_nhan}** cho đơn **{ma_don}** và sẽ bắt đầu in.

{tien_khi_nhan}

${SEE_ORDER}`,
    placeholders: [...COMMON, "da_nhan", "tien_khi_nhan"],
  },
  printing: {
    label: "Bắt đầu in", when: "Khi cả đơn chuyển sang bước đang in.", to: "customer", on: true,
    subject: "Đơn hàng {ma_don} đang được in",
    body: `Chào {ten_khach},

Cửa hàng đang in đơn **{ma_don}** của bạn. Từ lúc này đơn không sửa được nữa.

${SEE_ORDER}`,
    placeholders: COMMON,
  },
  shipped: {
    label: "Đã giao cho vận chuyển", when: "Khi cả đơn đã giao cho bên vận chuyển.", to: "customer", on: true,
    subject: "Đơn hàng {ma_don} đang trên đường tới bạn",
    body: `Chào {ten_khach},

Đơn **{ma_don}** đã được giao cho bên vận chuyển.

Mã vận đơn: **{ma_van_don}**

{tien_khi_nhan}

${SEE_ORDER}`,
    placeholders: [...COMMON, "ma_van_don", "tien_khi_nhan"],
  },
  delivered: {
    label: "Đã giao xong", when: "Khi đơn được đánh dấu đã giao xong.", to: "customer", on: true,
    subject: "Đơn hàng {ma_don} đã giao xong",
    body: `Chào {ten_khach},

Đơn **{ma_don}** đã giao xong. Cảm ơn bạn đã đặt áo ở {ten_cua_hang}.

Nếu áo có vấn đề gì, hãy trả lời mail này để cửa hàng xem giúp bạn.

${SEE_ORDER}`,
    placeholders: COMMON,
  },
  cancelled: {
    label: "Đơn đã huỷ", when: "Khi đơn bị huỷ, hoặc mọi bản in của đơn bị huỷ.", to: "customer", on: true,
    subject: "Đơn hàng {ma_don} đã huỷ",
    body: `Chào {ten_khach},

Đơn **{ma_don}** đã được huỷ.

{tien_tra_lai}

Nếu bạn không yêu cầu huỷ, hãy trả lời mail này để hỏi cửa hàng.`,
    placeholders: [...COMMON, "tien_tra_lai"],
  },
  new_order: {
    label: "Báo đơn mới cho cửa hàng", when: "Ngay khi có đơn mới. Gửi tới email của cửa hàng.", to: "shop", on: true,
    subject: "Đơn mới {ma_don}: {tong_tien}",
    body: `Đơn **{ma_don}** của {ten_khach}, {dien_thoai_khach}.

{san_pham}

Tổng cộng: **{tong_tien}**

{cach_tra_tien}

Giao đến: {dia_chi_giao}

{ghi_chu}

[Mở đơn trong trang quản trị]({link_quan_tri})`,
    placeholders: [...COMMON, "cach_tra_tien", "dien_thoai_khach", "email_khach", "dia_chi_giao", "ghi_chu", "link_quan_tri"],
  },
}
