import type { ContentPageData } from "../../modules/content-page/service"

/** Marks what only the shop can know. The admin warns before a page that still has it is shown to customers */
export const GAP = "[điền vào đây]"

const CONTACT = `Muốn biết đơn hàng đang ở đâu, bạn xem ở trang [Tra cứu đơn](/orders). Cần số đơn và email đã dùng khi đặt.

## Liên hệ cửa hàng

- Điện thoại: {dien_thoai}
- Zalo: {zalo}
- Email: {email}
- Facebook: {facebook}
- Instagram: {instagram}
- TikTok: {tiktok}
- Địa chỉ: {dia_chi}
- Giờ làm việc: {gio_lam_viec}

## Thông tin kinh doanh

- {cong_ty}
- Mã số thuế: {ma_so_thue}
`

/** Only what this application really does. The shop adds whatever else it does with customers' details */
const PRIVACY = `Trang này nói cửa hàng lưu gì về bạn khi bạn dùng trang web, và gửi gì cho bên khác.

## Khi bạn đặt hàng

Cửa hàng lưu họ tên, số điện thoại, email, địa chỉ nhận hàng, ghi chú, các món đã đặt và thiết kế của bạn. Những thông tin này dùng để in, giao hàng và liên hệ về đơn.

Xem lại đơn ở trang Tra cứu đơn cần đúng số đơn và email đã dùng khi đặt.

## Thiết kế của bạn

Khi bạn lưu thiết kế hoặc thêm áo vào giỏ, file thiết kế cùng ảnh bạn đã đưa vào được gửi lên nơi lưu file của cửa hàng. Mỗi thiết kế có một đường dẫn ngẫu nhiên. Ai có đường dẫn đó thì mở được file, nên bạn đừng đưa vào thiết kế những gì cần giữ kín.

## Trên máy của bạn

Trình duyệt nhớ giỏ hàng, thiết kế đã lưu, đơn vừa đặt và email dùng để tra cứu đơn. Xoá dữ liệu trang web trong trình duyệt là mất các thông tin này.

## Vẽ ảnh bằng AI

Khi bạn dùng công cụ vẽ ảnh bằng AI, lời mô tả của bạn được gửi tới OpenAI để vẽ, kèm một mã không có tên hay thông tin liên hệ của bạn. Lời mô tả và các ảnh đã vẽ được xoá khỏi cửa hàng sau một tuần. Ảnh bạn đã đặt lên áo được giữ cùng thiết kế đó.

Để giới hạn số ảnh mỗi ngày, cửa hàng đếm theo một mã ngẫu nhiên trong trình duyệt và một mã tính từ địa chỉ mạng. Địa chỉ mạng thật không được lưu cùng yêu cầu vẽ. Cửa hàng có thể dùng Cloudflare Turnstile để kiểm tra người dùng không phải là máy.

## Thanh toán

Nếu bạn chuyển khoản, dịch vụ SePay báo cho cửa hàng giao dịch đã vào tài khoản: số tiền, thời gian và nội dung chuyển khoản. Cửa hàng lưu lại để khớp với đơn. Ảnh mã QR được tạo bởi vietqr.app từ số tài khoản của cửa hàng, số tiền và mã thanh toán.

Trang web không hỏi và không lưu số thẻ hay mật khẩu ngân hàng của bạn.

## Liên hệ về thông tin của bạn

- Điện thoại: {dien_thoai}
- Email: {email}
- Địa chỉ: {dia_chi}
`

const SHIPPING = `Khách chọn cách giao và thấy phí giao hàng ở bước thanh toán, trước khi bấm đặt.

## Thời gian

Thời gian giao dự kiến: {ngay_giao}.

- Đơn được tính từ lúc nào: ${GAP}
- Đơn số lượng nhiều: ${GAP}

## Nơi giao

- Giao tới những đâu: ${GAP}
- Đơn vị giao hàng: ${GAP}

## Khi nhận hàng

- Khách có được mở gói kiểm tra trước khi trả tiền không: ${GAP}
- Giao không gặp khách thì làm gì: ${GAP}
`

const RETURNS = `## Áo in lỗi hoặc giao sai

- Những lỗi nào được đổi hoặc in lại: ${GAP}
- Khách cần báo trong bao lâu: ${GAP}
- Khách cần gửi kèm gì, ví dụ ảnh chụp áo và số đơn: ${GAP}
- Ai trả phí gửi lại: ${GAP}

## Đổi cỡ, đổi ý

Áo được in theo thiết kế riêng của từng khách.

- Có nhận đổi cỡ không, với điều kiện gì: ${GAP}
- Có nhận trả lại không, với điều kiện gì: ${GAP}

## Huỷ đơn và trả lại tiền

- Huỷ được tới lúc nào: ${GAP}
- Tiền đã chuyển khoản được trả lại bằng cách nào, trong bao lâu: ${GAP}

## Liên hệ

- Điện thoại: {dien_thoai}
- Zalo: {zalo}
- Email: {email}
`

const TERMS = `Người bán: ${GAP} (tên công ty hoặc hộ kinh doanh, địa chỉ, mã số thuế).

## Đơn hàng

- Khi nào đơn được coi là đã nhận: ${GAP}
- Khi nào cửa hàng có thể từ chối đơn: ${GAP}

## Giá và thanh toán

Giá ghi trên trang đã gồm hình in. Phí giao hàng hiện ở bước thanh toán.

- Giá đã gồm thuế chưa: ${GAP}

## Hình và chữ do khách đưa lên

- Ai chịu trách nhiệm về bản quyền của hình: ${GAP}
- Những nội dung cửa hàng không in: ${GAP}
- Cửa hàng có được dùng thiết kế của khách để giới thiệu không: ${GAP}

## Màu in

- Màu in có thể khác màu trên màn hình tới mức nào: ${GAP}

## Khi có tranh chấp

- Cách giải quyết: ${GAP}
`

type Starter = ContentPageData & { id: string }
const page = (id: string, slug: string, title: string, body: string, published: boolean, seo_description = ""): Starter => ({
  id: `cpage_starter_${id}`, slug, title, body: body.trim(), published, in_footer: true, seo_title: "", seo_description,
})

/** The first two are true of any shop that runs this application. The others are promises only a shop can make, so they start as drafts */
export const STARTER_PAGES: Starter[] = [
  page("contact", "lien-he", "Liên hệ", CONTACT, true, "Cách liên hệ cửa hàng và tra cứu đơn đã đặt."),
  page("shipping", "giao-hang", "Giao hàng", SHIPPING, false),
  page("returns", "doi-tra", "Đổi trả", RETURNS, false),
  page("privacy", "chinh-sach-bao-mat", "Chính sách bảo mật", PRIVACY, true, "Trang web lưu thông tin gì của bạn và gửi gì cho bên khác."),
  page("terms", "dieu-khoan", "Điều khoản", TERMS, false),
]
