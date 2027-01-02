import { DESIGN_DEFAULTS } from "./design-defaults"
import { DEFAULT_FONT } from "./fonts"
import type { SiteGroups } from "./groups"

const LOOKUP = { label: "Tra cứu đơn", href: "/orders" }

/**
 * What the store said and looked like before any of it could be edited. New shops start with it, and a group that
 * was never saved, or cannot be read any more, is shown as this.
 */
export const SITE_DEFAULTS: SiteGroups = {
  brand: {
    name: "TShirt Studio",
    tagline: "Thiết kế áo thun theo ý bạn",
    logo_url: null,
    favicon_url: null,
    share_image_url: null,
    colors: { ink: "#0a2a22", accent: "#ff5fa8", leaf: "#00a878", sun: "#ffc917", background: "#f4f6f5" },
    heading_font: DEFAULT_FONT,
  },
  seo: {
    title: "TShirt Studio: nghĩ ra câu gì, mặc câu đó",
    description: "Gõ một câu, xem nó trên áo thật, rồi tự sửa chữ, ảnh và màu áo ngay trên trình duyệt.",
  },
  design: DESIGN_DEFAULTS,
  status: { open: true, notice: "" },
  announcement: { on: false, text: "", link_label: "", link_href: "", starts_at: null, ends_at: null },
  delivery: { promised: { min_days: 3, max_days: 5 } },
  selling: { max_quantity: 100, per_page: 12, second_side_fee: 0, name_fee: 10_000, max_group: 50, group_deposit_from: 5 },
  contact: { phone: "", email: "", zalo: "", facebook: "", instagram: "", tiktok: "", address: "", hours: "", company: "", tax_code: "" },
  menus: {
    header: [
      { label: "Sản phẩm", href: "/products" },
      { label: "Mẫu", href: "/#mau" },
      { label: "Cách in", href: "/#cach-in" },
      { label: "Giá", href: "/#gia" },
      LOOKUP,
    ],
    footer: [
      { label: "Sản phẩm", href: "/products" },
      { label: "Mẫu có sẵn", href: "/#mau" },
      { label: "Giá", href: "/#gia" },
      { label: "Hỏi đáp", href: "/#faq" },
      LOOKUP,
    ],
  },
  home: {
    sections: [
      { id: "hero", type: "hero", visible: true, title: "Nói\nbằng áo", label: "Bạn muốn áo nói gì?", example: "Sài Gòn không ngủ", button: "In thử" },
      { id: "on_people", type: "on_people", visible: true, title: "Mặc lên trông thế này", note: "Ảnh minh họa. Hình in được ghép lên ảnh, chưa phải áo thật." },
      { id: "products", type: "products", visible: true, title: "In lên món nào?", note: "" },
      { id: "templates", type: "templates", visible: true, title: "Lấy một mẫu có sẵn", note: "" },
      {
        id: "process", type: "process", visible: true, title: "Áo được in thế nào", note: "Sáu bước, từ lúc nhận file tới lúc giao.",
        steps: [
          { title: "Soi file", text: "Hình phải nằm gọn trong vùng in và đủ nét khi lên khổ thật. Sai thì báo bạn trước khi in." },
          { title: "Ép phẳng", text: "Áo trơn được ép nóng một lượt. Vải phẳng thì mực mới ăn đều." },
          { title: "In", text: "Đầu phun chạy từng đường, đưa mực thẳng vào sợi vải. Áo màu tối được lót một lớp trắng trước." },
          { title: "Sấy", text: "Hơi nóng giữ mực lại trên vải. Áo ra khỏi máy được soi lại với bản bạn đã duyệt." },
          { title: "Gói", text: "Gấp gọn, bỏ hộp, dán kín." },
          { title: "Giao", text: "Lên xe, tới cửa nhà bạn." },
        ],
      },
      { id: "prices", type: "prices", visible: true, title: "Giá", note: "Đã gồm hình in. Phí giao hàng hiện ở bước thanh toán." },
      {
        id: "questions", type: "questions", visible: true, title: "Hỏi trước khi thử",
        items: [
          { question: "Đặt hàng thế nào?", answer: "Thiết kế xong thì thêm áo vào giỏ, điền địa chỉ, chọn cách giao và cách trả tiền. Phí giao hàng hiện ra trước khi bạn bấm đặt." },
          { question: "Không biết thiết kế thì sao?", answer: "Gõ một câu là có áo. Hoặc lấy một mẫu có sẵn rồi thay chữ của bạn vào." },
          { question: "Gửi được ảnh loại nào?", answer: "JPG, PNG hoặc SVG, tối đa 10 MB. Trình thiết kế cho biết ảnh của bạn in nét đến bao nhiêu cm." },
          { question: "Hình in to cỡ nào?", answer: "Mỗi sản phẩm có khung in riêng, vẽ sẵn trong trang thiết kế. Hình của bạn rộng, cao bao nhiêu cm thì hiện ở bước xem thử." },
          { question: "Lưu rồi sửa tiếp được không?", answer: "Được. Bấm Lưu, lần sau mở lại cùng loại áo trên máy này là thấy. Áo trong giỏ cũng sửa được." },
        ],
      },
      { id: "closing", type: "closing", visible: true, title: "Tới lượt bạn", button: "Chọn áo để thiết kế" },
    ],
  },
}
