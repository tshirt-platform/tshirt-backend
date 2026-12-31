import type { ReactNode } from "react"
import { Text } from "@medusajs/ui"

/** What to press on my.sepay.vn, in the order it is needed */
export function SepaySteps({ prefix }: { prefix: string }) {
  const steps: ReactNode[] = [
    <>Đăng nhập <b>my.sepay.vn</b>, vào <b>Ngân hàng</b> và liên kết tài khoản nhận tiền.</>,
    <>Vào <b>Cấu hình Công ty → Cấu hình chung → Cấu trúc mã thanh toán</b>. Đặt tiền tố <b>{prefix || "DH"}</b>, phần sau dài từ 10 đến 10 ký tự, loại <b>Số và chữ</b>, rồi bấm <b>Lưu lại</b>.</>,
    <>Ở trang này bấm <b>Tạo khoá</b>, chép lại khoá rồi bấm <b>Lưu</b>.</>,
    <>Vào <b>Tích hợp → Webhooks</b>, thêm webhook mới. Chọn sự kiện <b>Tiền vào</b>, dán địa chỉ webhook ở trên, kiểu dữ liệu <b>application/json</b>.</>,
    <>Để tắt hai ô lọc theo mã thanh toán. Nếu bật, khách ghi sai nội dung thì cửa hàng không được báo.</>,
    <>Phần bảo mật chọn <b>HMAC-SHA256</b> rồi dán khoá vừa chép. Bật <b>Tự động gửi lại khi server trả lỗi</b>.</>,
    <>Vào <b>Cấu hình Công ty → API Access</b>, bấm <b>+ Thêm API</b>, chép token vừa tạo, dán vào ô API Token ở trên và bấm <b>Lưu</b>.</>,
    <>Bấm <b>Gửi thử</b> ở dưới, sau đó bấm Gửi thử trong webhook trên SePay. Cả hai đều được thì bật cách chuyển khoản ở đầu trang.</>,
  ]
  return (
    <div className="px-4 py-4 md:px-6">
      <Text size="small" weight="plus">Làm trên my.sepay.vn</Text>
      <ol className="mt-2 flex list-decimal flex-col gap-y-1.5 pl-5">
        {steps.map((step, i) => <li key={i} className="txt-small text-ui-fg-subtle [&_b]:text-ui-fg-base [&_b]:font-medium">{step}</li>)}
      </ol>
    </div>
  )
}
